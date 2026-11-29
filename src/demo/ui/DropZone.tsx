import { useRef, useState } from 'react'
import { demoCopy } from '@/data/demo'
import type { EngineStatus, RecognitionResult } from '@/demo/types'

export interface DropZoneProps {
  recognition: RecognitionResult | null
  canRun: boolean
  status: EngineStatus
  onFilesSelected: (files: File[]) => void | Promise<void>
  onRun: () => void
  onClear: () => void
}

export function DropZone({
  recognition,
  canRun,
  status,
  onFilesSelected,
  onRun,
  onClear,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    onFilesSelected(Array.from(fileList))
  }

  const hasFiles =
    recognition !== null &&
    (recognition.recognized.length > 0 ||
      recognition.unrecognized.length > 0 ||
      recognition.rejected.length > 0)

  const isRunningOrPaused = status === 'running' || status === 'paused'

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragOver(false)
        handleFiles(event.dataTransfer.files)
      }}
      className={`rounded-2xl border border-dashed p-4 transition-colors ${
        dragOver ? 'border-stage-ink bg-stage-ink/10' : 'border-stage-ink/30 bg-[#121620]'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.csv,.json,.txt"
        onChange={(event) => {
          handleFiles(event.target.files)
          event.target.value = ''
        }}
        className="visually-hidden"
        aria-label="Choose local files to test"
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex w-full cursor-pointer flex-col items-start justify-between gap-2 rounded-xl p-2 text-left sm:flex-row sm:items-center"
      >
        <div>
          <span className="block text-sm font-medium text-stage-ink">
            Drop sample files here or browse locally
          </span>
          <span className="mt-0.5 block font-mono text-[0.6875rem] text-stage-ink/75">
            Accepted: .pdf, .csv, .json, .txt (max 10 MB each · processed locally in memory)
          </span>
        </div>

        <span className="mono-label shrink-0 rounded-full border border-stage-ink/30 px-3 py-1 text-[0.6875rem] text-stage-ink">
          Select files
        </span>
      </button>

      {hasFiles && recognition ? (
        <div className="mt-3 space-y-2 border-t border-stage-ink/15 pt-3">
          {recognition.usedFallback ? (
            <p className="font-mono text-[0.6875rem] text-caution">
              {demoCopy.fallbackRecognisedNote}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {recognition.recognized.map((item) => (
              <span
                key={`${item.entry.sha256}-${item.file.name}`}
                className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-verified/60 bg-verified/10 px-3 py-1 font-mono text-[0.6875rem] text-stage-ink"
              >
                <span aria-hidden="true" className="font-bold text-verified">
                  ✓
                </span>
                <span>{item.file.name}</span>
                <span className="text-stage-ink/75">
                  · {item.pack.title} ({item.entry.kind}
                  {item.entry.role ? ` · ${item.entry.role}` : ''})
                </span>
                {item.fallbackMatchedByName ? (
                  <span className="text-caution">· {demoCopy.fallbackRecognisedNote}</span>
                ) : null}
              </span>
            ))}

            {recognition.unrecognized.map((file) => (
              <span
                key={`unrec-${file.name}-${file.size}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-caution/60 bg-caution/10 px-3 py-1 font-mono text-[0.6875rem] text-stage-ink"
              >
                <span aria-hidden="true" className="font-bold text-caution">
                  ?
                </span>
                <span>{file.name}</span>
                <span className="text-stage-ink/80">· Not recognised</span>
              </span>
            ))}

            {recognition.rejected.map((item) => (
              <span
                key={`rej-${item.file.name}-${item.file.size}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-risk/70 bg-risk/10 px-3 py-1 font-mono text-[0.6875rem] text-stage-ink"
              >
                <span aria-hidden="true" className="font-bold text-risk">
                  !
                </span>
                <span>{item.file.name}</span>
                <span className="text-stage-ink/85">· {item.reason}</span>
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={!canRun || isRunningOrPaused}
              onClick={onRun}
              className="mono-label min-h-8 cursor-pointer rounded-full border border-stage-ink bg-stage-ink px-3.5 py-1 text-[0.6875rem] text-stage hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Run
            </button>
            <button
              type="button"
              onClick={onClear}
              className="mono-label min-h-8 cursor-pointer rounded-full border border-stage-ink/30 px-3.5 py-1 text-[0.6875rem] text-stage-ink hover:border-stage-ink"
            >
              Clear
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
