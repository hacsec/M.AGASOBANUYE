import React, { useRef, useState } from 'react'
import { CheckCircle2, FileVideo, ImageIcon, Loader2, UploadCloud, X, AlertCircle } from 'lucide-react'
import { LIMITS, extOf, formatBytes, type MediaKind } from '../../shared/sinema/uploads'

export type Slot = { file?: File; preview?: string; progress: number; status: 'empty' | 'selected' | 'uploading' | 'done' | 'error'; error?: string }

type Props = {
  kind: MediaKind
  label: string
  required?: boolean
  slot: Slot
  existing?: string
  locked?: boolean
  onSelect: (file: File) => void
  onClear: () => void
  tall?: boolean
}

export function DropZone({ kind, label, required, slot, existing, locked, onSelect, onClear, tall }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const isVideo = kind === 'video' || kind === 'trailer'
  const Icon = isVideo ? FileVideo : ImageIcon
  const rule = LIMITS[kind]

  const pick = (files: FileList | null) => {
    const f = files?.[0]
    if (f) onSelect(f)
  }

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{label}{required && <span className="text-red"> *</span>}</span>
        <span className="truncate text-xs text-dim">{rule.label}</span>
      </div>

      {slot.file ? (
        <div className={`rounded-xl border p-3 ${slot.status === 'error' ? 'border-red/60 bg-red/5' : 'border-line bg-ink'}`}>
          <div className="flex items-center gap-3">
            {slot.preview && !isVideo ? (
              <img src={slot.preview} alt="" className={`shrink-0 rounded-md object-cover ${kind === 'poster' ? 'h-14 w-10' : 'h-10 w-16'}`} />
            ) : (
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-panel"><Icon className="h-5 w-5 text-muted" /></span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{slot.file.name}</p>
              <p className="text-xs text-dim">{formatBytes(slot.file.size)} · {extOf(slot.file.name).toUpperCase()}</p>
            </div>
            <StatusBadge slot={slot} />
            {!locked && (
              <button type="button" onClick={onClear} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-dim hover:bg-white/10 hover:text-white" aria-label={`Remove ${label}`}>
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {(slot.status === 'uploading' || slot.status === 'done') && (
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className={`h-full rounded-full transition-[width] duration-150 ease-out ${slot.status === 'done' ? 'bg-emerald-500' : 'bg-red'}`} style={{ width: `${slot.progress}%` }} />
            </div>
          )}
          {slot.error && <p className="mt-2 flex items-start gap-1.5 text-xs text-white"><AlertCircle className="mt-px h-3.5 w-3.5 shrink-0 text-red" />{slot.error}</p>}
        </div>
      ) : (
        <button
          type="button"
          disabled={locked}
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true) }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files) }}
          className={`relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed px-4 text-center transition-colors duration-150 ${tall ? 'py-10' : 'py-6'} ${
            over ? 'border-red bg-red/10' : 'border-line bg-ink hover:border-white/30'
          }`}
        >
          {existing && <img src={existing} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" />}
          <UploadCloud className={`relative h-6 w-6 ${over ? 'text-red' : 'text-muted'}`} />
          <span className="relative text-sm"><span className="font-semibold text-white">Choose a file</span><span className="text-muted"> or drag it here</span></span>
          {existing && <span className="relative text-xs text-muted">Current file kept unless you replace it</span>}
        </button>
      )}
      <input ref={input} type="file" accept={rule.types.join(',') + ',' + rule.ext.map((e) => '.' + e).join(',')} className="hidden" onChange={(e) => { pick(e.target.files); e.target.value = '' }} />
    </div>
  )
}

function StatusBadge({ slot }: { slot: Slot }) {
  if (slot.status === 'uploading') return <span className="flex shrink-0 items-center gap-1 text-xs font-semibold tabular-nums"><Loader2 className="h-3.5 w-3.5 animate-spin text-red" />{slot.progress}%</span>
  if (slot.status === 'done') return <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" />Uploaded</span>
  if (slot.status === 'error') return <span className="shrink-0 text-xs font-semibold text-red">Failed</span>
  return <span className="shrink-0 text-xs text-dim">Ready to upload</span>
}
