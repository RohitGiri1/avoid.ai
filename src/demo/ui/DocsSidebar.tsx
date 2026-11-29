import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { demoCopy } from '@/data/demo'
import type { Pack, PackFileEntry, ScenarioId } from '@/demo/types'

export interface DocsSidebarProps {
  scenario: ScenarioId
  packs: readonly Pack[]
  highlightedPackId?: string | null
  manifestError?: string | null
  onUsePack: (pack: Pack) => void | Promise<void>
  resolveFileBytes?: (entry: PackFileEntry) => Promise<Uint8Array>
  resolveDownloadUrl?: (entry: PackFileEntry) => string
  mobileOpen: boolean
  onMobileOpenChange: (open: boolean) => void
  desktopFirstPackRef: RefObject<HTMLButtonElement | null>
  mobileFirstPackRef: RefObject<HTMLButtonElement | null>
}

async function defaultFetchBytes(entry: PackFileEntry): Promise<Uint8Array> {
  const res = await fetch(entry.path)
  if (!res.ok) {
    throw new Error(`Unable to read ${entry.name} (${res.status})`)
  }
  const buf = await res.arrayBuffer()
  return new Uint8Array(buf)
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

interface SidebarListProps {
  packs: readonly Pack[]
  highlightedPackId?: string | null
  manifestError?: string | null
  onUsePack: (pack: Pack) => void | Promise<void>
  onDownloadZip: (pack: Pack) => Promise<void>
  zippingPackId: string | null
  resolveDownloadUrl?: (entry: PackFileEntry) => string
  firstPackRef: RefObject<HTMLButtonElement | null>
  emptyRef?: RefObject<HTMLParagraphElement | null>
}

function SidebarList({
  packs,
  highlightedPackId,
  manifestError,
  onUsePack,
  onDownloadZip,
  zippingPackId,
  resolveDownloadUrl,
  firstPackRef,
  emptyRef,
}: SidebarListProps) {
  if (manifestError) {
    return (
      <p role="alert" className="mt-4 rounded-xl border border-risk/50 p-3 text-xs text-ink">
        {manifestError}
      </p>
    )
  }

  if (packs.length === 0) {
    return (
      <p
        ref={emptyRef}
        tabIndex={-1}
        className="mt-4 rounded-xl border border-line bg-paper p-4 text-xs text-muted outline-none"
      >
        {demoCopy.emptyPacks}
      </p>
    )
  }

  return (
    <div className="mt-4 space-y-4">
      {packs.map((pack, idx) => {
        const isHighlighted = highlightedPackId === pack.id
        return (
          <article
            key={pack.id}
            data-highlighted={isHighlighted ? 'true' : 'false'}
            className={`rounded-2xl border p-4 transition-colors ${
              isHighlighted ? 'border-ink bg-paper ring-1 ring-ink' : 'border-line bg-paper'
            }`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold tracking-tight text-ink">{pack.title}</h3>
                {isHighlighted ? (
                  <span className="mono-label rounded-full border border-ink px-2 py-0.5 text-[0.5625rem] text-ink">
                    Selected
                  </span>
                ) : null}
              </div>
              <span className="mono-label text-[0.625rem] text-muted">
                {pack.scenario === 'compliance' ? `Scenario: ${pack.persona}` : pack.persona}
              </span>
            </div>

            <p className="mt-1.5 text-xs leading-relaxed text-ink/85">{pack.summary}</p>
            <p className="mt-2 font-mono text-[0.6875rem] text-muted">
              <strong className="text-ink">What this tests:</strong> {pack.tests}
            </p>

            <ul className="mt-3 space-y-1.5 border-t border-line pt-2.5">
              {pack.files.map((entry) => {
                const href = resolveDownloadUrl ? resolveDownloadUrl(entry) : entry.path
                return (
                  <li
                    key={`${pack.id}-${entry.name}`}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <a
                      href={href}
                      download={entry.name}
                      className="truncate font-mono text-[0.6875rem] text-ink underline underline-offset-2 hover:opacity-80"
                    >
                      {entry.name}
                    </a>
                    <span className="shrink-0 font-mono text-[0.625rem] text-muted">
                      {entry.role ? `${entry.role} · ` : ''}
                      {formatBytes(entry.bytes)}
                    </span>
                  </li>
                )
              })}
            </ul>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                ref={idx === 0 ? firstPackRef : undefined}
                type="button"
                onClick={() => onUsePack(pack)}
                className="mono-label min-h-8 cursor-pointer rounded-full border border-ink bg-ink px-3 py-1 text-[0.6875rem] text-paper hover:opacity-90"
              >
                Use this pack
              </button>

              <button
                type="button"
                disabled={zippingPackId === pack.id}
                onClick={() => onDownloadZip(pack)}
                className="mono-label min-h-8 cursor-pointer rounded-full border border-line bg-paper px-3 py-1 text-[0.6875rem] text-ink hover:border-ink disabled:opacity-50"
              >
                {zippingPackId === pack.id ? 'Packing…' : 'Download pack (.zip)'}
              </button>
            </div>
          </article>
        )
      })}
    </div>
  )
}

export function DocsSidebar({
  scenario,
  packs,
  highlightedPackId,
  manifestError,
  onUsePack,
  resolveFileBytes = defaultFetchBytes,
  resolveDownloadUrl,
  mobileOpen,
  onMobileOpenChange,
  desktopFirstPackRef,
  mobileFirstPackRef,
}: DocsSidebarProps) {
  const [zippingPackId, setZippingPackId] = useState<string | null>(null)
  const [zipError, setZipError] = useState<string | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const drawerId = useId()

  const scenarioPacks = packs.filter((pack) => pack.scenario === scenario)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (mobileOpen) {
      if (!dialog.open) {
        dialog.showModal()
      }
      requestAnimationFrame(() => {
        if (mobileFirstPackRef.current) {
          mobileFirstPackRef.current.focus()
        } else {
          closeBtnRef.current?.focus()
        }
      })
    } else if (dialog.open) {
      dialog.close()
    }
  }, [mobileOpen, mobileFirstPackRef])

  const handleCloseDrawer = () => {
    onMobileOpenChange(false)
    requestAnimationFrame(() => {
      triggerRef.current?.focus()
    })
  }

  const handleDownloadZip = async (pack: Pack) => {
    setZipError(null)
    setZippingPackId(pack.id)
    try {
      const { zipSync } = await import('fflate')
      const filesMap: Record<string, Uint8Array> = {}
      for (const entry of pack.files) {
        filesMap[entry.name] = await resolveFileBytes(entry)
      }
      const zipped = zipSync(filesMap, { level: 6 })
      const blob = new Blob([new Uint8Array(zipped)], { type: 'application/zip' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${pack.id}.zip`
      document.body.appendChild(anchor)
      anchor.click()
      document.body.removeChild(anchor)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      setZipError(err instanceof Error ? err.message : 'Unable to build pack archive.')
    } finally {
      setZippingPackId(null)
    }
  }

  return (
    <>
      {/* Mobile Drawer Trigger (< 900px) */}
      <div className="min-[900px]:hidden">
        <button
          ref={triggerRef}
          type="button"
          aria-expanded={mobileOpen}
          aria-controls={drawerId}
          onClick={() => onMobileOpenChange(true)}
          className="mono-label inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-line bg-paper px-4 py-2 text-xs text-ink hover:border-ink"
        >
          <span>{demoCopy.sidebarTitle}</span>
          <span className="rounded-full border border-line px-2 py-0.5 text-[0.625rem] text-muted">
            {scenarioPacks.length}
          </span>
        </button>

        <dialog
          ref={dialogRef}
          id={drawerId}
          aria-label={demoCopy.sidebarTitle}
          onCancel={(event) => {
            event.preventDefault()
            handleCloseDrawer()
          }}
          onClick={(event) => {
            if (event.target === dialogRef.current) {
              handleCloseDrawer()
            }
          }}
          className="m-0 h-full max-h-none w-[min(22rem,92vw)] max-w-none border-r border-line bg-paper p-5 text-ink backdrop:bg-stage/60"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <h2 className="mono-label text-xs text-ink">{demoCopy.sidebarTitle}</h2>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={handleCloseDrawer}
              aria-label="Close sample documents drawer"
              className="mono-label min-h-8 cursor-pointer rounded-full border border-line px-3 py-1 text-[0.6875rem] text-ink hover:border-ink"
            >
              Close
            </button>
          </div>

          {zipError ? (
            <p role="alert" className="mt-3 text-xs text-risk">
              {zipError}
            </p>
          ) : null}

          <SidebarList
            packs={scenarioPacks}
            highlightedPackId={highlightedPackId}
            manifestError={manifestError}
            onUsePack={async (pack) => {
              await onUsePack(pack)
              onMobileOpenChange(false)
            }}
            onDownloadZip={handleDownloadZip}
            zippingPackId={zippingPackId}
            resolveDownloadUrl={resolveDownloadUrl}
            firstPackRef={mobileFirstPackRef}
          />
        </dialog>
      </div>

      {/* Desktop Sticky Sidebar (>= 900px) */}
      <aside
        aria-label={demoCopy.sidebarTitle}
        className="card-surface hidden bg-paper p-5 min-[900px]:block"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
          <h2 className="mono-label text-xs text-ink">{demoCopy.sidebarTitle}</h2>
          <span className="mono-label text-[0.625rem] text-muted">
            {scenarioPacks.length} {scenarioPacks.length === 1 ? 'pack' : 'packs'}
          </span>
        </div>

        {zipError ? (
          <p role="alert" className="mt-3 text-xs text-risk">
            {zipError}
          </p>
        ) : null}

        <SidebarList
          packs={scenarioPacks}
          highlightedPackId={highlightedPackId}
          manifestError={manifestError}
          onUsePack={onUsePack}
          onDownloadZip={handleDownloadZip}
          zippingPackId={zippingPackId}
          resolveDownloadUrl={resolveDownloadUrl}
          firstPackRef={desktopFirstPackRef}
        />
      </aside>
    </>
  )
}
