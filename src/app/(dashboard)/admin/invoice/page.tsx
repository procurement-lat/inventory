'use client'

import { useState } from 'react'
import { InvoiceUpload } from '@/components/invoice/invoice-upload'
import { InvoiceReview } from '@/components/invoice/invoice-review'
import { ProcessedInvoice } from '@/app/api/invoice/process/route'
import { Badge } from '@/components/ui/badge'

export default function InvoicePage() {
  const [invoices, setInvoices] = useState<ProcessedInvoice[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [completedCount, setCompletedCount] = useState(0)

  const allDone = invoices.length > 0 && currentIndex >= invoices.length

  function handleAllProcessed(results: ProcessedInvoice[]) {
    setInvoices(results)
    setCurrentIndex(0)
    setCompletedCount(0)
  }

  function handleInvoiceDone() {
    setCompletedCount((c) => c + 1)
    setCurrentIndex((i) => i + 1)
  }

  function reset() {
    setInvoices([])
    setCurrentIndex(0)
    setCompletedCount(0)
  }

  // All done
  if (allDone) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Process Invoice</h1>
        <div className="rounded-lg border bg-white p-12 text-center space-y-4">
          <div className="text-5xl">✅</div>
          <p className="text-lg font-medium">
            All {completedCount} invoice{completedCount > 1 ? 's' : ''} processed successfully
          </p>
          <button onClick={reset} className="text-sm text-primary underline">
            Process more invoices
          </button>
        </div>
      </div>
    )
  }

  // Reviewing invoices one by one
  if (invoices.length > 0 && currentIndex < invoices.length) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Process Invoice</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Review and approve changes before updating inventory
            </p>
          </div>
          {invoices.length > 1 && (
            <Badge variant="outline" className="text-sm px-3 py-1">
              Invoice {currentIndex + 1} of {invoices.length}
            </Badge>
          )}
        </div>
        <InvoiceReview
          invoice={invoices[currentIndex]}
          onDone={handleInvoiceDone}
          onBack={currentIndex === 0 ? reset : () => setCurrentIndex((i) => i - 1)}
        />
      </div>
    )
  }

  // Upload screen
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Process Invoice</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Upload one or more invoices to automatically update inventory stock
        </p>
      </div>
      <InvoiceUpload onAllProcessed={handleAllProcessed} />
    </div>
  )
}
