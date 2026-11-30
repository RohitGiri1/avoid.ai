import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import ts from 'typescript'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_ROOT = path.resolve(__dirname, '..')

/**
 * Scans a binary buffer for JPEG APP1 Exif headers containing TIFF IFD0 GPSInfo (tag 0x8825).
 * Returns true if GPS EXIF metadata is detected.
 */
export function scanJpegForGpsExif(buffer) {
  if (!buffer || buffer.length < 16) return false
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) return false

  let pos = 2
  while (pos + 4 <= buffer.length) {
    if (buffer[pos] !== 0xff) break
    while (pos < buffer.length && buffer[pos] === 0xff) pos++
    if (pos >= buffer.length) break
    const marker = buffer[pos++]

    // Standalone markers (RSTn, TEM, SOI, EOI, SOS)
    if (marker === 0xd9 || marker === 0xda) break
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue

    if (pos + 2 > buffer.length) break
    const segLen = buffer.readUInt16BE(pos)
    if (segLen < 2 || pos + segLen > buffer.length) break

    if (marker === 0xe1 && segLen >= 16) {
      const exifHeader = buffer.subarray(pos + 2, pos + 8).toString('ascii')
      if (exifHeader === 'Exif\0\0') {
        const tiffStart = pos + 8
        const byteOrder = buffer.subarray(tiffStart, tiffStart + 2).toString('ascii')
        const isLE = byteOrder === 'II'
        const isBE = byteOrder === 'MM'
        if (isLE || isBE) {
          const read16 = (off) =>
            isLE ? buffer.readUInt16LE(tiffStart + off) : buffer.readUInt16BE(tiffStart + off)
          const read32 = (off) =>
            isLE ? buffer.readUInt32LE(tiffStart + off) : buffer.readUInt32BE(tiffStart + off)

          const ifdOffset = read32(4)
          if (tiffStart + ifdOffset + 2 <= pos + segLen) {
            const entryCount = read16(ifdOffset)
            for (let i = 0; i < entryCount; i++) {
              const entryOff = ifdOffset + 2 + i * 12
              if (tiffStart + entryOff + 12 > pos + segLen) break
              const tag = read16(entryOff)
              if (tag === 0x8825) {
                return true
              }
            }
          }
        }
      }
    }

    pos += segLen
  }

  return false
}

function getPropertyKeyName(propName) {
  if (ts.isIdentifier(propName) || ts.isStringLiteral(propName) || ts.isNumericLiteral(propName)) {
    return propName.text
  }
  return ''
}

function scanDataAst(filePath, content) {
  const sf = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true)
  const todos = []
  const todoVerifyItems = []
  let founderPhoto = null
  const contacts = { email: null, linkedin: null }

  function visit(node, keyTrail) {
    if (ts.isPropertyAssignment(node)) {
      const key = getPropertyKeyName(node.name)
      const nextTrail = key ? [...keyTrail, key] : keyTrail

      if (
        ts.isStringLiteral(node.initializer) ||
        ts.isNoSubstitutionTemplateLiteral(node.initializer)
      ) {
        const val = node.initializer.text.trim()
        const pathLabel = nextTrail.join('.')

        if (pathLabel === 'site.founder.photo' || pathLabel === 'founder.photo') {
          founderPhoto = val
        }
        if (pathLabel === 'site.contact.email' || pathLabel === 'contact.email') {
          contacts.email = val
        }
        if (pathLabel === 'site.contact.linkedin' || pathLabel === 'contact.linkedin') {
          contacts.linkedin = val
        }

        if (
          val.toUpperCase() === 'TODO' ||
          ((pathLabel.endsWith('contact.email') || pathLabel.endsWith('contact.linkedin')) &&
            val === '')
        ) {
          todos.push({
            file: filePath,
            path: pathLabel || 'unknown',
            value: val || '(empty)',
          })
        }
      } else {
        visit(node.initializer, nextTrail)
      }
      return
    }

    if (ts.isArrayLiteralExpression(node)) {
      node.elements.forEach((el, idx) => {
        const trail = [...keyTrail, `[${idx}]`]
        if (ts.isStringLiteral(el) || ts.isNoSubstitutionTemplateLiteral(el)) {
          if (el.text.trim().toUpperCase() === 'TODO') {
            todos.push({
              file: filePath,
              path: trail.join('.'),
              value: el.text.trim(),
            })
          }
        } else {
          // Extract todoVerify entries when walking stats.ts
          const trailStr = keyTrail.join('.')
          if (trailStr === 'todoVerify' && ts.isObjectLiteralExpression(el)) {
            let id = ''
            let claim = ''
            let reason = ''
            for (const prop of el.properties) {
              if (!ts.isPropertyAssignment(prop)) continue
              const k = getPropertyKeyName(prop.name)
              if (
                ts.isStringLiteral(prop.initializer) ||
                ts.isNoSubstitutionTemplateLiteral(prop.initializer)
              ) {
                if (k === 'id') id = prop.initializer.text
                if (k === 'claim') claim = prop.initializer.text
                if (k === 'reason') reason = prop.initializer.text
              }
            }
            if (id || claim) {
              todoVerifyItems.push({ id, claim, reason })
            }
          }
          visit(el, trail)
        }
      })
      return
    }

    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      const nextTrail = [...keyTrail, node.name.text]
      if (node.initializer) {
        visit(node.initializer, nextTrail)
      }
      return
    }

    ts.forEachChild(node, (child) => visit(child, keyTrail))
  }

  visit(sf, [])
  return { todos, todoVerifyItems, founderPhoto, contacts }
}

async function listFilesRecursive(dir, baseDir) {
  const out = []
  let entries = []
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    const abs = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...(await listFilesRecursive(abs, baseDir)))
    } else {
      out.push(path.relative(baseDir, abs))
    }
  }
  return out
}

export async function runPrelaunchCheck(rootDir = DEFAULT_ROOT) {
  const dataDir = path.join(rootDir, 'src', 'data')
  const publicDir = path.join(rootDir, 'public')

  const dataFiles = (await fs.readdir(dataDir)).filter((f) => f.endsWith('.ts')).sort()

  const todos = []
  const missingFiles = []
  const warnings = []
  const verifyBeforeSharing = []
  let founderPhoto = null
  const contacts = { email: null, linkedin: null }

  for (const fileName of dataFiles) {
    const abs = path.join(dataDir, fileName)
    const rel = path.relative(rootDir, abs)
    const content = await fs.readFile(abs, 'utf8')
    const parsed = scanDataAst(rel, content)
    todos.push(...parsed.todos)
    verifyBeforeSharing.push(...parsed.todoVerifyItems)
    if (parsed.founderPhoto !== null) founderPhoto = parsed.founderPhoto
    if (parsed.contacts.email !== null) contacts.email = parsed.contacts.email
    if (parsed.contacts.linkedin !== null) contacts.linkedin = parsed.contacts.linkedin
  }

  // Verify contact completeness
  if (contacts.email === null || contacts.email === '' || contacts.email.toUpperCase() === 'TODO') {
    if (!todos.some((t) => t.path.endsWith('contact.email'))) {
      todos.push({
        file: 'src/data/site.ts',
        path: 'site.contact.email',
        value: contacts.email || '(missing)',
      })
    }
  }
  if (
    contacts.linkedin === null ||
    contacts.linkedin === '' ||
    contacts.linkedin.toUpperCase() === 'TODO'
  ) {
    if (!todos.some((t) => t.path.endsWith('contact.linkedin'))) {
      todos.push({
        file: 'src/data/site.ts',
        path: 'site.contact.linkedin',
        value: contacts.linkedin || '(missing)',
      })
    }
  }

  // Verify founder photo file on disk + JPEG GPS EXIF scan
  if (founderPhoto && founderPhoto.toUpperCase() !== 'TODO') {
    const cleanRel = founderPhoto.replace(/^\/+/, '')
    const absPhoto = path.join(publicDir, cleanRel)
    try {
      const stat = await fs.stat(absPhoto)
      if (!stat.isFile()) {
        missingFiles.push({
          path: `public/${cleanRel}`,
          reason: 'Referenced founder photo is not a file.',
        })
      } else {
        const bytes = await fs.readFile(absPhoto)
        if (scanJpegForGpsExif(bytes)) {
          warnings.push(
            `GPS EXIF metadata found in public/${cleanRel} — strip EXIF location tags before publishing.`,
          )
        }
      }
    } catch {
      missingFiles.push({
        path: `public/${cleanRel}`,
        reason: 'Referenced founder.photo file does not exist.',
      })
    }
  }

  // Scan public/ JPEGs for stray GPS EXIF metadata
  const publicFiles = await listFilesRecursive(publicDir, publicDir)
  for (const relPub of publicFiles) {
    if (!/\.(jpe?g)$/i.test(relPub)) continue
    const absPub = path.join(publicDir, relPub)
    if (founderPhoto && relPub === founderPhoto.replace(/^\/+/, '')) continue
    try {
      const bytes = await fs.readFile(absPub)
      if (scanJpegForGpsExif(bytes)) {
        warnings.push(
          `GPS EXIF metadata found in public/${relPub} — strip EXIF location tags before publishing.`,
        )
      }
    } catch {
      // ignore unreadable asset
    }
  }

  const exitCode = todos.length > 0 || missingFiles.length > 0 ? 1 : 0

  return {
    rootDir,
    todos,
    missingFiles,
    warnings,
    verifyBeforeSharing,
    publicFileCount: publicFiles.length,
    exitCode,
  }
}

export function formatPrelaunchReport(result) {
  const lines = []
  lines.push('=== Avoid Prelaunch Check ===')
  lines.push('')

  lines.push(`1. TODO placeholders & missing fields (${result.todos.length}):`)
  if (result.todos.length === 0) {
    lines.push('   - None')
  } else {
    for (const item of result.todos) {
      lines.push(`   - [${item.file}] ${item.path} = "${item.value}"`)
    }
  }
  lines.push('')

  lines.push(`2. Missing referenced files (${result.missingFiles.length}):`)
  if (result.missingFiles.length === 0) {
    lines.push('   - None')
  } else {
    for (const item of result.missingFiles) {
      lines.push(`   - ${item.path}: ${item.reason}`)
    }
  }
  lines.push('')

  lines.push(`3. Warnings (${result.warnings.length}):`)
  if (result.warnings.length === 0) {
    lines.push('   - None')
  } else {
    for (const warn of result.warnings) {
      lines.push(`   - WARNING: ${warn}`)
    }
  }
  lines.push('')

  lines.push(`4. Verify before sharing (${result.verifyBeforeSharing.length}):`)
  if (result.verifyBeforeSharing.length === 0) {
    lines.push('   - None')
  } else {
    for (const item of result.verifyBeforeSharing) {
      lines.push(`   - verify before sharing [${item.id}]: ${item.claim} (${item.reason})`)
    }
  }
  lines.push('')

  lines.push(
    result.exitCode === 0
      ? 'RESULT: PASS (exit 0) — all placeholders and referenced files look populated.'
      : 'RESULT: FAIL (exit 1) — fill TODO placeholders or add missing files before sharing.',
  )
  return lines.join('\n')
}

const isDirectCli =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href

if (isDirectCli) {
  const rootFlagIdx = process.argv.indexOf('--root')
  const targetRoot =
    rootFlagIdx !== -1 && process.argv[rootFlagIdx + 1]
      ? path.resolve(process.argv[rootFlagIdx + 1])
      : process.cwd()

  runPrelaunchCheck(targetRoot)
    .then((result) => {
      console.log(formatPrelaunchReport(result))
      process.exit(result.exitCode)
    })
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}
