import type {
  DemoManifest,
  Pack,
  PackFileEntry,
  RecognitionResult,
  RecognizedFile,
  RejectedFile,
  ScenarioId,
} from '@/demo/types'

export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const ACCEPTED_EXTENSIONS = ['.pdf', '.csv', '.json', '.txt'] as const

export function bytesToHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let out = ''
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0')
  }
  return out
}

export function hasExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase()
  return ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext))
}

export function validateFile(file: { name: string; size: number }): string | null {
  if (!hasExtension(file.name)) {
    return `Unsupported file type. Accepted: ${ACCEPTED_EXTENSIONS.join(', ')}.`
  }
  if (file.size > MAX_FILE_BYTES) {
    return 'File exceeds the 10 MB size limit.'
  }
  return null
}

async function readFileArrayBuffer(file: Blob): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') {
    return file.arrayBuffer()
  }
  return new Response(file).arrayBuffer()
}

export async function computeSha256(
  input: Blob | ArrayBuffer | Uint8Array,
): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle || typeof subtle.digest !== 'function') {
    return null
  }

  let buffer: ArrayBuffer
  if (input instanceof ArrayBuffer) {
    buffer = input
  } else if (ArrayBuffer.isView(input)) {
    const copy = new Uint8Array(input.byteLength)
    copy.set(new Uint8Array(input.buffer, input.byteOffset, input.byteLength))
    buffer = copy.buffer
  } else {
    buffer = await readFileArrayBuffer(input)
  }

  const digest = await subtle.digest('SHA-256', buffer)
  return bytesToHex(digest)
}

export function shortHash(sha256: string): string {
  return sha256.slice(0, 12)
}

export async function recognizeFiles(
  files: readonly File[],
  manifest: DemoManifest,
  options?: { scenario?: ScenarioId; forceFallback?: boolean },
): Promise<RecognitionResult> {
  const recognized: RecognizedFile[] = []
  const unrecognized: File[] = []
  const rejected: RejectedFile[] = []
  let usedFallback = false

  const candidatePacks: readonly Pack[] = options?.scenario
    ? manifest.packs.filter((p) => p.scenario === options.scenario)
    : manifest.packs

  for (const file of files) {
    const rejectionReason = validateFile(file)
    if (rejectionReason) {
      rejected.push({ file, reason: rejectionReason })
      continue
    }

    const hash = options?.forceFallback ? null : await computeSha256(file)

    let matchedPack: Pack | null = null
    let matchedEntry: PackFileEntry | null = null

    if (hash) {
      for (const pack of candidatePacks) {
        const found = pack.files.find((entry) => entry.sha256.toLowerCase() === hash)
        if (found) {
          matchedPack = pack
          matchedEntry = found
          break
        }
      }
      if (matchedPack && matchedEntry) {
        recognized.push({
          file,
          pack: matchedPack,
          entry: matchedEntry,
          sha256: hash,
        })
      } else {
        unrecognized.push(file)
      }
      continue
    }

    // Insecure context fallback: match by exact filename + byte size
    usedFallback = true
    for (const pack of candidatePacks) {
      const found = pack.files.find(
        (entry) => entry.name === file.name && entry.bytes === file.size,
      )
      if (found) {
        matchedPack = pack
        matchedEntry = found
        break
      }
    }

    if (matchedPack && matchedEntry) {
      recognized.push({
        file,
        pack: matchedPack,
        entry: matchedEntry,
        sha256: matchedEntry.sha256,
        fallbackMatchedByName: true,
      })
    } else {
      unrecognized.push(file)
    }
  }

  return { recognized, unrecognized, rejected, usedFallback }
}
