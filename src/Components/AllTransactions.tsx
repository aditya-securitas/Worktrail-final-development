import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  FileText,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useAuth } from '../useAuth'
import { API_ENDPOINTS, getAPI_HEADER } from '../endpoint'

type AllTransactionRow = {
  TransactionID: number
  CandidateName: string
  Email: string | null
  Phone: string | null
  OrganizationID: number | null
  OrganizationName: string | null
  CompanyName: string | null
  GSTNumber: string | null
  Amount: number
  Currency: string | null
  RazorpayOrderID: string | null
  RazorpayPaymentID: string | null
  Status: string
  InvoiceStatus: string | null
  PaymentInvoice: string | null
  FailureReason: string | null
  CreatedAt: string
  PaidAt: string | null
  UpdatedAt: string | null
}

type ToastState = { text: string; type: 'success' | 'error' | 'info' } | null

const formatDateTime = (value: string | null | undefined) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

const formatCurrency = (amount: number, currency = 'INR') => {
  const num = Number(amount)
  if (!Number.isFinite(num)) return `${currency} 0.00`
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    maximumFractionDigits: 2,
  }).format(num)
}

const fileToBase64DataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('Unable to read the selected PDF file.'))
      }
    }
    reader.onerror = () => reject(new Error('Failed to read the selected PDF file.'))
    reader.readAsDataURL(file)
  })

export default function AllTransactions() {
  const { user } = useAuth()
  const roleNorm = String(user?.Usertype || '').toLowerCase().trim().replace(/[\s_-]+/g, '')
  const canAccess = roleNorm === 'management' || roleNorm === 'superadmin'

  const [transactions, setTransactions] = useState<AllTransactionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [invoiceFilter, setInvoiceFilter] = useState<'All' | 'Generated' | 'Pending'>('All')
  const [currentPage, setCurrentPage] = useState(1)
  const [uploadingTxnId, setUploadingTxnId] = useState<number | null>(null)
  const [toast, setToast] = useState<ToastState>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const targetTxnRef = useRef<AllTransactionRow | null>(null)
  const pageSize = 20

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ text, type })
    window.setTimeout(() => setToast(null), 4000)
  }, [])

  const loadTransactions = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await axios.get(API_ENDPOINTS.managementAllTransactions, {
        headers: getAPI_HEADER(),
      })
      const rows = response.data?.data
      if (!Array.isArray(rows)) {
        throw new Error('The transactions endpoint returned an invalid response.')
      }
      setTransactions(rows)
    } catch (loadError: any) {
      setError(
        loadError?.response?.data?.message ||
          loadError?.message ||
          'Unable to load payment transactions.'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (canAccess) {
      void loadTransactions()
    } else {
      setLoading(false)
    }
  }, [canAccess, loadTransactions])

  const triggerUploadPicker = (txn: AllTransactionRow) => {
    const invoiceState = String(txn.PaymentInvoice || '').trim().toLowerCase()
    if (invoiceState === 'generated' || invoiceState === 'downloaded') {
      showToast('Payment invoice is already uploaded and cannot be re-uploaded.', 'info')
      return
    }
    if (!txn.RazorpayPaymentID || !txn.RazorpayPaymentID.trim()) {
      showToast('Cannot upload invoice without a Razorpay Payment ID.', 'error')
      return
    }
    targetTxnRef.current = txn
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
      fileInputRef.current.click()
    }
  }

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    const targetTxn = targetTxnRef.current
    event.target.value = ''
    targetTxnRef.current = null

    if (!file || !targetTxn || !targetTxn.RazorpayPaymentID) return

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    if (!isPdf) {
      showToast('Please select a valid PDF file.', 'error')
      return
    }
    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
      showToast('PDF size must be greater than 0 and at most 10 MB.', 'error')
      return
    }

    setUploadingTxnId(targetTxn.TransactionID)
    try {
      const pdfBase64 = await fileToBase64DataUrl(file)
      const response = await axios.post(
        API_ENDPOINTS.managementUploadPaymentInvoice,
        {
          transactionId: targetTxn.TransactionID,
          razorpayOrderId: targetTxn.RazorpayOrderID,
          razorpayPaymentId: targetTxn.RazorpayPaymentID.trim(),
          pdfBase64,
          fileName: file.name,
        },
        { headers: getAPI_HEADER() }
      )

      const updatedStatus = response.data?.data?.PaymentInvoice || 'Generated'
      setTransactions((prev) =>
        prev.map((row) =>
          row.TransactionID === targetTxn.TransactionID
            ? { ...row, PaymentInvoice: updatedStatus }
            : row
        )
      )
      showToast(
        response.data?.message ||
          `Invoice saved as ${targetTxn.RazorpayPaymentID}.pdf and marked as Generated.`,
        'success'
      )
    } catch (uploadError: any) {
      showToast(
        uploadError?.response?.data?.message ||
          uploadError?.message ||
          'Failed to upload payment invoice.',
        'error'
      )
    } finally {
      setUploadingTxnId(null)
    }
  }

  const paidTransactions = useMemo(
    () => transactions.filter((t) => String(t.Status || '').trim().toLowerCase() === 'paid'),
    [transactions]
  )

  const stats = useMemo(() => {
    const total = paidTransactions.length
    const paid = paidTransactions.length
    const generated = paidTransactions.filter((t) => {
      const s = String(t.PaymentInvoice || '').trim().toLowerCase()
      return s === 'generated' || s === 'downloaded'
    }).length
    const pendingUpload = paidTransactions.filter((t) => {
      const s = String(t.PaymentInvoice || '').trim().toLowerCase()
      return Boolean(t.RazorpayPaymentID) && s !== 'generated' && s !== 'downloaded'
    }).length
    return { total, paid, generated, pendingUpload }
  }, [paidTransactions])

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return paidTransactions.filter((txn) => {
      const invoiceState = String(txn.PaymentInvoice || '').trim().toLowerCase()
      const isUploaded = invoiceState === 'generated' || invoiceState === 'downloaded'
      if (invoiceFilter === 'Generated' && !isUploaded) return false
      if (invoiceFilter === 'Pending' && isUploaded) return false

      if (!q) return true
      return (
        String(txn.TransactionID).includes(q) ||
        String(txn.CandidateName || '').toLowerCase().includes(q) ||
        String(txn.Email || '').toLowerCase().includes(q) ||
        String(txn.Phone || '').toLowerCase().includes(q) ||
        String(txn.CompanyName || '').toLowerCase().includes(q) ||
        String(txn.OrganizationName || '').toLowerCase().includes(q) ||
        String(txn.GSTNumber || '').toLowerCase().includes(q) ||
        String(txn.RazorpayOrderID || '').toLowerCase().includes(q) ||
        String(txn.RazorpayPaymentID || '').toLowerCase().includes(q)
      )
    })
  }, [paidTransactions, searchQuery, invoiceFilter])

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedTransactions = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredTransactions.slice(start, start + pageSize)
  }, [filteredTransactions, safePage])

  if (!canAccess) {
    return (
      <div className="mx-auto mt-16 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-lg">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Access Restricted</h2>
        <p className="mt-2 text-sm text-slate-500">
          All Transactions and invoice uploads are available exclusively to Management and Superadmin accounts.
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 pb-10">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => void handleFileChange(e)}
      />

      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 flex items-center gap-3 rounded-2xl px-5 py-3.5 text-xs font-bold shadow-xl ${
            toast.type === 'success'
              ? 'bg-emerald-600 text-white'
              : toast.type === 'error'
              ? 'bg-rose-600 text-white'
              : 'bg-slate-900 text-white'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-200" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4 text-rose-200" />
          ) : (
            <Sparkles className="h-4 w-4 text-sky-200" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Hero Header */}
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#021523] via-[#063249] to-[#0b616d] p-6 text-white shadow-[0_20px_50px_-15px_rgba(3,31,48,0.45)] ring-1 ring-inset ring-white/15 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-100 backdrop-blur-md">
              <ClipboardList className="h-3.5 w-3.5 text-emerald-300" />
              Payment Transactions Registry
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              All Transactions
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-200/90">
              View all payment transaction records and upload official tax invoice PDFs linked to each Razorpay Payment ID.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadTransactions()}
            disabled={loading}
            className="inline-flex h-11 cursor-pointer items-center gap-2 self-start rounded-2xl border border-white/25 bg-white/15 px-5 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md transition hover:bg-white/25 disabled:opacity-60 lg:self-auto"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      {/* Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Transactions
          </span>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">{stats.total}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
            Paid Transactions
          </span>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-emerald-700">{stats.paid}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-teal-600">
            Invoices Generated
          </span>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-teal-700">{stats.generated}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
            Awaiting Invoice Upload
          </span>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-amber-700">{stats.pendingUpload}</p>
        </div>
      </section>

      {/* Filters Bar */}
      <section className="flex flex-col gap-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setCurrentPage(1)
            }}
            placeholder="Search email, order ID, payment ID, candidate, company..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-xs font-medium text-slate-800 outline-none focus:border-teal-600 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={invoiceFilter}
            onChange={(e) => {
              setInvoiceFilter(e.target.value as 'All' | 'Generated' | 'Pending')
              setCurrentPage(1)
            }}
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none focus:border-teal-600 focus:bg-white"
          >
            <option value="All">All Payment Invoices</option>
            <option value="Generated">Invoice Generated</option>
            <option value="Pending">Invoice Not Uploaded</option>
          </select>

          <span className="text-xs font-bold text-slate-500">
            {filteredTransactions.length} paid records
          </span>
        </div>
      </section>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadTransactions()}
            className="cursor-pointer rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Transactions Table */}
      <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1220px] text-left text-xs">
            <thead className="border-b border-slate-200/80 bg-slate-50 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Upload Invoice</th>
                <th className="px-4 py-3.5">Txn ID</th>
                <th className="px-4 py-3.5">Candidate &amp; Email</th>
                <th className="px-4 py-3.5">Company / Organization</th>
                <th className="px-4 py-3.5">Amount</th>
                <th className="px-4 py-3.5">Order ID</th>
                <th className="px-4 py-3.5">Razorpay Payment ID</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Payment Invoice</th>
                <th className="px-4 py-3.5">Created / Paid At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-14 text-center text-slate-500">
                    <RefreshCw className="mx-auto mb-2 h-6 w-6 animate-spin text-teal-600" />
                    Loading all payment transactions...
                  </td>
                </tr>
              ) : paginatedTransactions.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-14 text-center text-slate-500">
                    <FileText className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                    No transactions match the active filters.
                  </td>
                </tr>
              ) : (
                paginatedTransactions.map((txn) => {
                  const invoiceState = String(txn.PaymentInvoice || '').trim().toLowerCase()
                  const isGenerated = invoiceState === 'generated'
                  const isDownloaded = invoiceState === 'downloaded'
                  const isUploaded = isGenerated || isDownloaded
                  const isUploading = uploadingTxnId === txn.TransactionID
                  const hasPaymentId = Boolean(txn.RazorpayPaymentID && txn.RazorpayPaymentID.trim())
                  const statusLower = String(txn.Status || '').toLowerCase()

                  return (
                    <tr key={txn.TransactionID} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        {isUploaded ? (
                          <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-600">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            {isDownloaded ? 'Downloaded' : 'Uploaded'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => triggerUploadPicker(txn)}
                            disabled={!hasPaymentId || isUploading}
                            title={
                              hasPaymentId
                                ? `Upload PDF saved as ${txn.RazorpayPaymentID}.pdf`
                                : 'Razorpay Payment ID is required before uploading'
                            }
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#064e5b] to-[#0d9488] px-3 py-2 text-[11px] font-bold text-white shadow-xs transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {isUploading ? (
                              <>
                                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                Uploading...
                              </>
                            ) : (
                              <>
                                <Upload className="h-3.5 w-3.5" />
                                Upload PDF
                              </>
                            )}
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-extrabold tabular-nums text-slate-700">
                        #{txn.TransactionID}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">{txn.CandidateName || '—'}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">{txn.Email || '—'}</div>
                        {txn.Phone && (
                          <div className="mt-0.5 text-[11px] text-slate-400">{txn.Phone}</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-800">{txn.CompanyName || '—'}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          Org: {txn.OrganizationName || 'Unassigned'}
                        </div>
                        {txn.GSTNumber && (
                          <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                            GST: {txn.GSTNumber}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-extrabold tabular-nums text-slate-900">
                        {formatCurrency(txn.Amount, txn.Currency || 'INR')}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-slate-700">
                        {txn.RazorpayOrderID || '—'}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-slate-700">
                        {txn.RazorpayPaymentID || '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            statusLower === 'paid'
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                              : statusLower === 'failed'
                              ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                              : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                          }`}
                        >
                          {txn.Status || '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {isDownloaded ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                            <CheckCircle2 className="h-3 w-3" />
                            Downloaded
                          </span>
                        ) : isGenerated ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-[10px] font-bold text-teal-700 ring-1 ring-teal-200">
                            <FileCheck2 className="h-3 w-3" />
                            Generated
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500">
                            Not Uploaded
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-[11px] text-slate-600">
                        <div>Created: {formatDateTime(txn.CreatedAt)}</div>
                        <div className="mt-0.5 text-slate-400">
                          Paid: {formatDateTime(txn.PaidAt)}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <footer className="flex flex-col justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-4 sm:flex-row sm:items-center">
          <span className="text-xs font-medium text-slate-500">
            Showing {filteredTransactions.length ? (safePage - 1) * pageSize + 1 : 0}–
            {Math.min(safePage * pageSize, filteredTransactions.length)} of {filteredTransactions.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="h-8 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-xs font-bold text-slate-600">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="h-8 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </footer>
      </section>
    </div>
  )
}
