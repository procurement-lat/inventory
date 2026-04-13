'use client'

import { useState, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { ProcessedInvoice } from '@/app/api/invoice/process/route'
import { Upload, FileText, ImageIcon, Loader2, X, CheckCircle, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'

interface FileEntry {
  file: File
  status: 'pending' | 'processing' | 'done' | 'error'
  error?: string
  result?: ProcessedInvoice
}

interface Props {
  onAllProcessed: (invoices: ProcessedInvoice[]) => void
}

const ACCEPTED = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']

export function InvoiceUpload({ onAllProcessed }: Props) {
  const [files, setFiles] = useState<FileEntry[]>([])
  const [dragging, setDragging] = useState(false)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  function addFiles(newFiles: File[]) {
    const valid = newFiles.filter((f) => {
      if (!ACCEPTED.includes(f.type)) {
        toast.error(`${f.name}: unsupported format`)
        return false
      }
      return true
    })
    setFiles((prev) => [
      ...prev,
      ...valid.map((f) => ({ file: f, status: 'pending' as const })),
    ])
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  async function processAll() {
    if (files.length === 0) return
    setLoading(true)

    const results: ProcessedInvoice[] = []

    for (let i = 0; i < files.length; i++) {
      const entry = files[i]
      if (entry.status === 'done') {
        if (entry.result) results.push(entry.result)
        continue
      }

      // Mark as processing
      setFiles((prev) => prev.map((f, idx) =>
        idx === i ? { ...f, status: 'processing' } : f
      ))

      try {
        const formData = new FormData()
        formData.append('file', entry.file)

        const res = await fetch('/api/invoice/process', {
          method: 'POST',
          body: formData,
        })

        if (!res.ok) {
          const err = await res.json()
          throw new Error(err.error ?? 'Failed to process')
        }

        const data: ProcessedInvoice = await res.json()

        setFiles((prev) => prev.map((f, idx) =>
          idx === i ? { ...f, status: 'done', result: data } : f
        ))

        if (data.items.length > 0) results.push(data)
        else toast.warning(`${entry.file.name}: no items found`)

      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed'
        setFiles((prev) => prev.map((f, idx) =>
          idx === i ? { ...f, status: 'error', error: message } : f
        ))
        toast.error(`${entry.file.name}: ${message}`)
      }
    }

    setLoading(false)

    if (results.length > 0) {
      onAllProcessed(results)
    }
  }

  const pendingCount = files.filter((f) => f.status === 'pending').length
  const doneCount = files.filter((f) => f.status === 'done').length
  const errorCount = files.filter((f) => f.status === 'error').length

  return (
    <div className="space-y-4 max-w-2xl">
      {/* Drop zone */}
      <div
        className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors cursor-pointer
          ${dragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/30 hover:border-primary/50 bg-white'}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          addFiles(Array.from(e.dataTransfer.files))
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => addFiles(Array.from(e.target.files ?? []))}
        />
        <Upload className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
        <p className="font-medium">Drop invoices here or click to upload</p>
        <p className="text-sm text-muted-foreground mt-1">
          PDF, JPG, PNG, WebP — multiple files supported
        </p>
      </div>

      {/* File list */}
      {files.length > 0 && (
        <div className="rounded-lg border bg-white divide-y">
          {files.map((entry, index) => (
            <div key={index} className="flex items-center gap-3 px-4 py-3">
              {entry.file.type === 'application/pdf'
                ? <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
                : <ImageIcon className="h-5 w-5 text-muted-foreground shrink-0" />
              }
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{entry.file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {(entry.file.size / 1024).toFixed(1)} KB
                </p>
              </div>
              <div className="shrink-0 flex items-center gap-2">
                {entry.status === 'pending' && (
                  <span className="text-xs text-muted-foreground">Pending</span>
                )}
                {entry.status === 'processing' && (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                )}
                {entry.status === 'done' && (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                )}
                {entry.status === 'error' && (
                  <span className="flex items-center gap-1 text-xs text-destructive">
                    <AlertCircle className="h-4 w-4" />
                    {entry.error}
                  </span>
                )}
                {entry.status !== 'processing' && (
                  <button
                    onClick={() => removeFile(index)}
                    className="text-muted-foreground hover:text-destructive"
                    title="Remove"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Summary */}
      {files.length > 0 && (
        <div className="flex items-center gap-4 text-sm text-muted-foreground px-1">
          <span>{files.length} file{files.length > 1 ? 's' : ''}</span>
          {doneCount > 0 && <span className="text-green-600">{doneCount} done</span>}
          {errorCount > 0 && <span className="text-destructive">{errorCount} failed</span>}
          {pendingCount > 0 && <span>{pendingCount} pending</span>}
        </div>
      )}

      {/* Info */}
      <div className="bg-blue-50 rounded-lg p-4 text-sm text-blue-700 space-y-1">
        <p className="font-medium">What happens next:</p>
        <ul className="list-disc list-inside space-y-0.5 text-blue-600">
          <li>Each invoice is processed one by one</li>
          <li>Items matched against your inventory automatically</li>
          <li>New items researched online for full details</li>
          <li>You review and approve all invoices together</li>
        </ul>
      </div>

      <Button
        onClick={processAll}
        disabled={files.length === 0 || loading}
        className="w-full"
        size="lg"
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Processing invoices... (30-60s each)
          </>
        ) : (
          `Process ${files.length > 0 ? files.length : ''} Invoice${files.length !== 1 ? 's' : ''}`
        )}
      </Button>
    </div>
  )
}
