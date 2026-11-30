import { spawnSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { site, type SiteConfig } from '@/data/site'
import { teamCopy } from '@/data/teamCopy'
import {
  buildFounderJourney,
  getFounderInitials,
  isTodo,
  isValidSameOriginPhoto,
  resolveTeamContacts,
  shouldShowBullTugOfWar,
} from '@/lib/team'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..')
const CHECK_SCRIPT = path.join(ROOT_DIR, 'scripts', 'check-prelaunch.mjs')

const tempDirs: string[] = []

async function makeTempProject(opts: {
  siteTs: string
  statsTs?: string
  files?: Record<string, Buffer | string>
}): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'avoid-prelaunch-'))
  tempDirs.push(dir)
  await fs.mkdir(path.join(dir, 'src', 'data'), { recursive: true })
  await fs.mkdir(path.join(dir, 'public'), { recursive: true })

  await fs.writeFile(path.join(dir, 'src', 'data', 'site.ts'), opts.siteTs, 'utf8')
  await fs.writeFile(
    path.join(dir, 'src', 'data', 'stats.ts'),
    opts.statsTs ??
      `export const todoVerify = [{ id: 'sample-verify', claim: 'Verify quote', reason: 'Need primary link' }] as const`,
    'utf8',
  )

  if (opts.files) {
    for (const [relPath, content] of Object.entries(opts.files)) {
      const abs = path.join(dir, relPath)
      await fs.mkdir(path.dirname(abs), { recursive: true })
      await fs.writeFile(abs, content)
    }
  }
  return dir
}

/**
 * Builds a minimal valid JPEG byte buffer optionally containing an EXIF APP1 block
 * with TIFF Little-Endian IFD0 and a 0x8825 GPSInfo tag.
 */
function buildSyntheticJpeg(withGpsTag: boolean): Buffer {
  if (!withGpsTag) {
    // Minimal SOI + APP0 + EOI
    return Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xd9])
  }

  // TIFF header (8 bytes): "II", 0x002A, offset=8
  // IFD0: 1 entry (count=1, 2 bytes) + 12-byte entry + 4-byte nextIFD(0)
  const tagId = 0x8825 // GPSInfoIFDPointer
  const app1Payload = Buffer.alloc(6 + 8 + 2 + 12 + 4)
  app1Payload.write('Exif\0\0', 0, 'ascii')
  app1Payload.write('II', 6, 'ascii')
  app1Payload.writeUInt16LE(42, 8)
  app1Payload.writeUInt32LE(8, 10)
  // IFD0 at tiff offset 8 -> payload offset 14
  app1Payload.writeUInt16LE(1, 14) // 1 entry
  app1Payload.writeUInt16LE(tagId, 16) // GPS tag
  app1Payload.writeUInt16LE(4, 18) // LONG
  app1Payload.writeUInt32LE(1, 20)
  app1Payload.writeUInt32LE(0, 22)
  app1Payload.writeUInt32LE(0, 26) // next IFD

  const lenBuf = Buffer.alloc(2)
  lenBuf.writeUInt16BE(app1Payload.length + 2, 0)

  return Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff, 0xe1]),
    lenBuf,
    app1Payload,
    Buffer.from([0xff, 0xd9]),
  ])
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    await fs.rm(dir, { recursive: true, force: true })
  }
})

describe('P11 team data helpers and gating rules', () => {
  it('detects TODO and empty placeholders and resolves initials and photo paths cleanly', () => {
    expect(isTodo('TODO')).toBe(true)
    expect(isTodo(' todo ')).toBe(true)
    expect(isTodo('')).toBe(true)
    expect(isTodo(undefined)).toBe(true)
    expect(isTodo(null)).toBe(true)
    expect(isTodo('Avoid')).toBe(false)

    expect(getFounderInitials('TODO')).toBe('A')
    expect(getFounderInitials('')).toBe('A')
    expect(getFounderInitials('Rohit Giri')).toBe('RG')
    expect(getFounderInitials('Meera')).toBe('ME')

    expect(isValidSameOriginPhoto('TODO')).toBe(false)
    expect(isValidSameOriginPhoto('https://example.com/a.jpg')).toBe(false)
    expect(isValidSameOriginPhoto('/team/founder.jpg')).toBe(true)
  })

  it('builds founder journey in education -> experience -> Now order and hides empty/TODO groups', () => {
    // Current placeholder config hides TODO education, experience, and story cleanly
    const placeholderJourney = buildFounderJourney(
      site.founder,
      teamCopy.nowNodeText,
      teamCopy.nowPeriod,
    )
    expect(placeholderJourney.education).toHaveLength(0)
    expect(placeholderJourney.experience).toHaveLength(0)
    expect(placeholderJourney.showStory).toBe(false)
    expect(placeholderJourney.nodes).toHaveLength(1)
    expect(placeholderJourney.nodes[0]?.isNow).toBe(true)
    expect(placeholderJourney.nodes[0]?.title).toBe('Building Avoid')

    // Filled fixture preserves exact order: education -> experience -> Now
    const filledFounder: SiteConfig['founder'] = {
      name: 'Rohit Giri',
      title: 'Founder',
      photo: '/team/rohit.jpg',
      photoAlt: 'Rohit Giri portrait',
      oneLiner: 'Building verifiable lending workflows.',
      education: [
        { period: '2014–2018', title: 'B.Tech CSE', org: 'Example Institute' },
        { period: '2018–2020', title: 'M.S.', org: 'Example University' },
      ],
      experience: [
        { period: '2020–2022', title: 'Risk Analyst', org: 'Sample NBFC' },
        { period: '2022–2024', title: 'Product Lead', org: 'Credit Tech Co' },
        { period: '2024–2026', title: 'Systems Engineer', org: 'Fintech Co' },
      ],
      story: 'Started after watching credit teams reconcile mismatched statements by hand.',
    }
    const built = buildFounderJourney(filledFounder, teamCopy.nowNodeText, teamCopy.nowPeriod)
    expect(built.education).toHaveLength(2)
    expect(built.experience).toHaveLength(3)
    expect(built.showStory).toBe(true)
    expect(built.nodes.map((n) => n.category)).toEqual([
      'education',
      'education',
      'experience',
      'experience',
      'experience',
      'now',
    ])
    expect(built.nodes[5]?.title).toBe('Building Avoid')
  })

  it('gates investor tug-of-war on metaphor and enforces contact visibility rules', () => {
    expect(shouldShowBullTugOfWar({ name: 'AJVC', metaphor: 'bull' })).toBe(true)
    expect(shouldShowBullTugOfWar({ name: 'AJVC', metaphor: 'none' })).toBe(false)
    expect(shouldShowBullTugOfWar({ name: 'TODO', metaphor: 'bull' })).toBe(false)

    // Placeholder contacts hidden cleanly
    const todoContacts = resolveTeamContacts(site.contact)
    expect(todoContacts.hasEmail).toBe(false)
    expect(todoContacts.hasLinkedin).toBe(false)
    expect(todoContacts.hasAnyContact).toBe(false)

    // Only email
    const emailOnly = resolveTeamContacts({ email: 'founder@avoid.ai', linkedin: 'TODO' })
    expect(emailOnly).toEqual({
      emailHref: 'mailto:founder@avoid.ai',
      linkedinHref: null,
      hasEmail: true,
      hasLinkedin: false,
      hasAnyContact: true,
    })

    // Only LinkedIn (bare domain normalized to https)
    const linkedinOnly = resolveTeamContacts({
      email: '',
      linkedin: 'linkedin.com/in/avoid-founder',
    })
    expect(linkedinOnly).toEqual({
      emailHref: null,
      linkedinHref: 'https://linkedin.com/in/avoid-founder',
      hasEmail: false,
      hasLinkedin: true,
      hasAnyContact: true,
    })
  })

  it('never contains TODO anywhere in teamCopy or cofounder rendered labels', () => {
    for (const val of Object.values(teamCopy)) {
      expect(/\bTODO\b/i.test(val), `Found TODO in teamCopy: ${val}`).toBe(false)
    }
    expect(/\bTODO\b/i.test(site.cofounderSlot.subtitle)).toBe(false)
    expect(/\bTODO\b/i.test(site.cofounderSlot.tag)).toBe(false)
    for (const bullet of site.cofounderSlot.lookingFor) {
      expect(/\bTODO\b/i.test(bullet)).toBe(false)
    }
  })
})

describe('P11 check:prelaunch CLI audit script', () => {
  it('exits 1 on current repo reporting TODO placeholders and todoVerify items', () => {
    const res = spawnSync('node', [CHECK_SCRIPT, '--root', ROOT_DIR], { encoding: 'utf8' })
    expect(res.status).toBe(1)
    expect(res.stdout).toContain('TODO placeholders & missing fields')
    expect(res.stdout).toContain('site.founder.name')
    expect(res.stdout).toContain('site.contact.email')
    expect(res.stdout).toContain('site.ask.amountInr')
    expect(res.stdout).toContain('site.ask.useOfFunds')
    expect(res.stdout).toContain('verify before sharing [manual-review-time]')
    expect(res.stdout).toContain('verify before sharing [digital-lending-directions-2025]')
  })

  it('exits 0 on a clean filled fixture with clean JPEG even when optional ask fields are unset', async () => {
    const dir = await makeTempProject({
      siteTs: `export const site = {
        investor: { name: 'AJVC', metaphor: 'bull' },
        contact: { email: 'founder@avoid.ai', linkedin: 'https://www.linkedin.com/in/founder' },
        founder: {
          name: 'Rohit Giri',
          title: 'Founder',
          photo: '/team/founder.jpg',
          photoAlt: 'Portrait',
          oneLiner: 'Building Avoid.',
          education: [{ period: '2016', title: 'BTech', org: 'Inst' }],
          experience: [{ period: '2022', title: 'Lead', org: 'Co' }],
          story: 'Story text.',
        },
        ask: {
          amountInr: 5_000_000,
          useOfFunds: [
            { id: 'eng', label: 'Engineering', percent: 60 },
            { id: 'ops', label: 'Pilots', percent: 40 },
          ],
        },
      }`,
      files: {
        'public/team/founder.jpg': buildSyntheticJpeg(false),
      },
    })

    const res = spawnSync('node', [CHECK_SCRIPT, '--root', dir], { encoding: 'utf8' })
    expect(res.status).toBe(0)
    expect(res.stdout).toContain('RESULT: PASS (exit 0)')
    expect(res.stdout).toContain('Warnings (0)')
    expect(res.stdout).toContain('site.ask.runwayMonths (optional, not set)')
    expect(res.stdout).toContain('site.ask.founderCommitment (optional, not set)')
  })

  it('exits 1 when referenced founder photo does not exist on disk and warns on JPEG GPS EXIF', async () => {
    const missingDir = await makeTempProject({
      siteTs: `export const site = {
        contact: { email: 'founder@avoid.ai', linkedin: 'https://linkedin.com/in/a' },
        founder: { photo: '/team/missing.jpg' },
        ask: {
          amountInr: 5000000,
          useOfFunds: [
            { id: 'eng', label: 'Engineering', percent: 60 },
            { id: 'ops', label: 'Pilots', percent: 40 },
          ],
        },
      }`,
    })
    const missingRes = spawnSync('node', [CHECK_SCRIPT, '--root', missingDir], {
      encoding: 'utf8',
    })
    expect(missingRes.status).toBe(1)
    expect(missingRes.stdout).toContain('public/team/missing.jpg')

    const gpsDir = await makeTempProject({
      siteTs: `export const site = {
        contact: { email: 'founder@avoid.ai', linkedin: 'https://linkedin.com/in/a' },
        founder: { photo: '/team/gps.jpg' },
        ask: {
          amountInr: 5000000,
          useOfFunds: [
            { id: 'eng', label: 'Engineering', percent: 60 },
            { id: 'ops', label: 'Pilots', percent: 40 },
          ],
        },
      }`,
      files: {
        'public/team/gps.jpg': buildSyntheticJpeg(true),
      },
    })
    const gpsRes = spawnSync('node', [CHECK_SCRIPT, '--root', gpsDir], { encoding: 'utf8' })
    expect(gpsRes.status).toBe(0)
    expect(gpsRes.stdout).toContain('WARNING: GPS EXIF metadata found in public/team/gps.jpg')
  })

  it('exits 1 on missing ask.amountInr or bad useOfFunds percentage sum', async () => {
    const missingAmountDir = await makeTempProject({
      siteTs: `export const site = {
        contact: { email: 'founder@avoid.ai', linkedin: 'https://linkedin.com/in/a' },
        ask: {
          amountInr: undefined,
          useOfFunds: [
            { id: 'a', label: 'Eng', percent: 50 },
            { id: 'b', label: 'Ops', percent: 50 },
          ],
        },
      }`,
    })
    const missingAmtRes = spawnSync('node', [CHECK_SCRIPT, '--root', missingAmountDir], {
      encoding: 'utf8',
    })
    expect(missingAmtRes.status).toBe(1)
    expect(missingAmtRes.stdout).toContain('site.ask.amountInr')

    const badSumDir = await makeTempProject({
      siteTs: `export const site = {
        contact: { email: 'founder@avoid.ai', linkedin: 'https://linkedin.com/in/a' },
        ask: {
          amountInr: 5000000,
          useOfFunds: [
            { id: 'a', label: 'Eng', percent: 40 },
            { id: 'b', label: 'Ops', percent: 30 },
          ],
        },
      }`,
    })
    const badSumRes = spawnSync('node', [CHECK_SCRIPT, '--root', badSumDir], {
      encoding: 'utf8',
    })
    expect(badSumRes.status).toBe(1)
    expect(badSumRes.stdout).toContain('sum is 70%')
  })
})
