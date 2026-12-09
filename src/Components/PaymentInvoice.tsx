import { useCallback, useEffect, useState, useMemo } from 'react'
import axios from 'axios'
import {
  FileText,
  LoaderCircle,
  Receipt,
  ShieldAlert,
  Search,
  CheckCircle2,
  RefreshCw,
  Calendar,
  CreditCard,
  ShieldCheck,
  ArrowDownToLine,
  FileCheck
} from 'lucide-react'
import { useAuth } from '../useAuth'
import { API_ENDPOINTS, getAPI_HEADER } from '../endpoint'

type PaymentInvoiceRecord = {
  TransactionID: number
  CandidateName: string
  Email: string
  Amount: number
  SubtotalAmount?: number
  GSTPercent?: number
  GstAmount?: number
  Currency: string
  RazorpayOrderID: string
  RazorpayPaymentID: string | null
  InvoiceStatus: 'Generated' | 'Downloaded'
  PaymentInvoice?: string | null
  Quantity?: number
  PaidAt: string | null
  CreatedAt: string
}

const formatDate = (value: string | null | undefined) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

const formatCurrency = (amount: number, currency: string = 'INR') => {
  const num = Number(amount)
  if (!Number.isFinite(num)) return `${currency} 0.00`
  return `${currency} ${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const getErrorMessage = async (error: unknown) => {
  const response = (error as { response?: { data?: unknown } })?.response
  const data = response?.data
  if (data instanceof Blob) {
    try {
      const parsed = JSON.parse(await data.text())
      return parsed?.message || 'Unable to download this acknowledgement slip.'
    } catch {
      return 'Unable to download this acknowledgement slip.'
    }
  }
  return (data as { message?: string } | undefined)?.message ||
    (error as { message?: string })?.message ||
    'Unable to download this acknowledgement slip.'
}

export default function AcknowledgementSlip() {
  const { user } = useAuth()
  const role = String(user?.Usertype || '').toLowerCase().replace(/[\s_-]+/g, '')
  const isClient = ['client', 'internalclient', 'internetclient'].includes(role)
  const [invoices, setInvoices] = useState<PaymentInvoiceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [downloadingOrderId, setDownloadingOrderId] = useState<string | null>(null)
  const [downloadingPaymentId, setDownloadingPaymentId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const loadInvoices = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await axios.get(API_ENDPOINTS.payments.invoices, {
        headers: getAPI_HEADER(),
      })
      const rows = response.data?.data
      if (!Array.isArray(rows)) {
        throw new Error('The acknowledgement slip service returned an invalid response.')
      }
      setInvoices(rows)
    } catch (loadError) {
      setError(await getErrorMessage(loadError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isClient && user?.EmailID) {
      void loadInvoices()
    } else {
      setLoading(false)
    }
  }, [isClient, user?.EmailID, loadInvoices])

  const downloadInvoice = async (invoice: PaymentInvoiceRecord) => {
    setDownloadingOrderId(invoice.RazorpayOrderID)
    setError('')
    try {
      const response = await axios.post(
        API_ENDPOINTS.payments.downloadInvoice,
        {
          orderId: invoice.RazorpayOrderID,
          razorpayOrderId: invoice.RazorpayOrderID,
          quantity: invoice.Quantity,
          subtotalAmount: invoice.SubtotalAmount,
          gstPercent: invoice.GSTPercent,
          gstAmount: invoice.GstAmount,
        },
        {
          headers: getAPI_HEADER(),
          responseType: 'blob',
        }
      )
      const blob = new Blob([response.data], { type: 'application/pdf' })
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = `Worktrail-Acknowledgement-Slip-${invoice.RazorpayOrderID.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
      setInvoices((current) => current.map((item) =>
        item.RazorpayOrderID === invoice.RazorpayOrderID
          ? { ...item, InvoiceStatus: 'Downloaded' }
          : item
      ))
    } catch (downloadError) {
      setError(await getErrorMessage(downloadError))
    } finally {
      setDownloadingOrderId(null)
    }
  }

  const downloadUploadedPaymentInvoice = async (invoice: PaymentInvoiceRecord) => {
    const paymentId = String(invoice.RazorpayPaymentID || '').trim()
    if (!paymentId) {
      setError('Razorpay Payment ID is missing for this transaction.')
      return
    }
    setDownloadingPaymentId(paymentId)
    setError('')
    try {
      const response = await axios.post(
        API_ENDPOINTS.payments.uploadedInvoiceBase64,
        { razorpayPaymentId: paymentId },
        { headers: getAPI_HEADER() }
      )
      const fileData = response.data?.data
      if (!fileData?.base64) {
        throw new Error('Payment invoice PDF data was not returned by the server.')
      }

      const binaryStr = window.atob(String(fileData.base64))
      const bytes = new Uint8Array(binaryStr.length)
      for (let i = 0; i < binaryStr.length; i += 1) {
        bytes[i] = binaryStr.charCodeAt(i)
      }

      const blob = new Blob([bytes], { type: fileData.mimeType || 'application/pdf' })
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = fileData.fileName || `${paymentId}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)

      setInvoices((current) =>
        current.map((item) =>
          String(item.RazorpayPaymentID || '').trim() === paymentId
            ? { ...item, PaymentInvoice: fileData.PaymentInvoice || 'Downloaded' }
            : item
        )
      )
    } catch (downloadError) {
      setError(await getErrorMessage(downloadError))
    } finally {
      setDownloadingPaymentId(null)
    }
  }

  // Summary statistics
  const totalAmount = useMemo(() => {
    return invoices.reduce((acc, curr) => acc + (Number(curr.Amount) || 0), 0)
  }, [invoices])

  const defaultCurrency = invoices[0]?.Currency || 'INR'

  const downloadedCount = useMemo(() => {
    return invoices.filter((inv) => inv.InvoiceStatus === 'Downloaded').length
  }, [invoices])

  const filteredInvoices = useMemo(() => {
    if (!searchQuery.trim()) return invoices
    const q = searchQuery.toLowerCase().trim()
    return invoices.filter((inv) =>
      inv.CandidateName.toLowerCase().includes(q) ||
      inv.Email.toLowerCase().includes(q) ||
      inv.RazorpayOrderID.toLowerCase().includes(q) ||
      (inv.RazorpayPaymentID && inv.RazorpayPaymentID.toLowerCase().includes(q))
    )
  }, [invoices, searchQuery])

  if (!isClient) {
    return (
      <div className="mx-auto mt-16 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-lg shadow-slate-100">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-8 ring-rose-50/50">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">Access Restricted</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Acknowledgement slip history and official payment receipts are available exclusively to verified client accounts.
        </p>
      </div>
    )
  }

  return (
    <section className="w-full space-y-6 animate-fade-in">
      {/* Header Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white shadow-md shadow-emerald-500/20">
            <Receipt className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                Acknowledgement Slips
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" /> Client Portal
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500">
              Payment acknowledgement slips & official receipts for <span className="font-medium text-slate-700">{user?.EmailID}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadInvoices()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 active:scale-95 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-emerald-600' : 'text-slate-400'}`} />
          Refresh
        </button>
      </div>

      {/* Metrics Banner */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {/* Metric 1 */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Acknowledgement Slips</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <FileText className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{invoices.length}</span>
            <span className="text-xs text-slate-500 font-medium">record{invoices.length === 1 ? '' : 's'}</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            {downloadedCount} downloaded / {invoices.length - downloadedCount} ready
          </div>
        </div>

        {/* Metric 2 */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Amount Paid</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CreditCard className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-700">
              {formatCurrency(totalAmount, defaultCurrency)}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Settled securely via Razorpay Gateway
          </div>
        </div>

        {/* Metric 3 */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Latest Transaction</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Calendar className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">
              {invoices[0] ? formatDate(invoices[0].PaidAt || invoices[0].CreatedAt) : '—'}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500 truncate" title={invoices[0]?.RazorpayOrderID}>
            {invoices[0] ? `Order: ${invoices[0].RazorpayOrderID}` : 'No transactions recorded'}
          </div>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-sm text-rose-800 shadow-xs">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadInvoices()}
            className="rounded-lg bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800 transition hover:bg-rose-200"
          >
            Retry
          </button>
        </div>
      )}

      {/* Table Card Container */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
        {/* Search & Filter Header */}
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search candidate, email, order ID..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-4 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
          <div className="text-xs font-semibold text-slate-500">
            Showing {filteredInvoices.length} of {invoices.length} acknowledgement slip{invoices.length === 1 ? '' : 's'}
          </div>
        </div>

        {/* Table Body / Loading / Empty */}
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <LoaderCircle className="h-8 w-8 animate-spin text-emerald-600" />
            <p className="text-sm font-semibold text-slate-600">Loading acknowledgement slips…</p>
            <p className="text-xs text-slate-400">Fetching verified transaction history</p>
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="py-16 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <FileText className="h-7 w-7" />
            </div>
            <h3 className="text-base font-bold text-slate-800">No acknowledgement slips found</h3>
            <p className="mt-1 text-xs text-slate-500 max-w-xs mx-auto">
              {searchQuery
                ? `No results matching "${searchQuery}". Try searching with a different term.`
                : 'Acknowledgement slips for successful candidate verification payments will appear here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-4">Candidate / Client</th>
                  <th className="px-6 py-4">Amount</th>
                  <th className="px-6 py-4">Order Details</th>
                  <th className="px-6 py-4">Date Paid</th>
                  <th className="px-6 py-4">Acknowledgement Slip</th>
                  <th className="px-6 py-4 text-right">Action</th>
                  <th className="px-6 py-4 text-right">Payment Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredInvoices.map((invoice) => {
                  const isDownloading = downloadingOrderId === invoice.RazorpayOrderID
                  const isDownloaded = invoice.InvoiceStatus === 'Downloaded'
                  const paymentId = String(invoice.RazorpayPaymentID || '').trim()
                  const paymentInvoiceState = String(invoice.PaymentInvoice || '').trim().toLowerCase()
                  const isPaymentInvoiceGenerated =
                    paymentInvoiceState === 'generated' && Boolean(paymentId)
                  const isPaymentInvoiceDownloaded =
                    paymentInvoiceState === 'downloaded'
                  const isDownloadingUploaded = downloadingPaymentId === paymentId

                  return (
                    <tr
                      key={invoice.TransactionID}
                      className="transition-colors hover:bg-slate-50/60"
                    >
                      {/* Candidate & Email */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 font-bold text-slate-700 text-xs">
                            {invoice.CandidateName ? invoice.CandidateName.charAt(0).toUpperCase() : 'C'}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 leading-tight">
                              {invoice.CandidateName}
                            </div>
                            <div className="text-xs text-slate-500 font-normal mt-0.5">
                              {invoice.Email}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Amount */}
                      <td className="px-6 py-4">
                        <div className="font-extrabold text-slate-900">
                          {invoice.Currency} {Number(invoice.Amount).toFixed(2)}
                        </div>
                        {Number(invoice.GstAmount ?? 0) > 0 ? (
                          <div className="text-[11px] font-medium text-slate-500 mt-0.5">
                            Base: {invoice.Currency} {Number(invoice.SubtotalAmount ?? (Number(invoice.Amount) - Number(invoice.GstAmount))).toFixed(2)} + GST ({Number(invoice.GSTPercent ?? 0)}%): {invoice.Currency} {Number(invoice.GstAmount).toFixed(2)}
                          </div>
                        ) : (
                          <div className="text-[11px] font-medium text-emerald-600 flex items-center gap-1 mt-0.5">
                            <CheckCircle2 className="h-3 w-3" /> Paid in full
                          </div>
                        )}
                      </td>

                      {/* Order & Payment ID */}
                      <td className="px-6 py-4">
                        <div className="font-mono text-xs font-semibold text-slate-700">
                          {invoice.RazorpayOrderID}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                          Pay ID: {invoice.RazorpayPaymentID || '—'}
                        </div>
                      </td>

                      {/* Paid Date */}
                      <td className="px-6 py-4 text-xs font-medium text-slate-600">
                        {formatDate(invoice.PaidAt || invoice.CreatedAt)}
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4">
                        {isDownloaded ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600 border border-slate-200">
                            <FileCheck className="h-3.5 w-3.5 text-slate-500" />
                            Downloaded
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Ready
                          </span>
                        )}
                      </td>

                      {/* Download Action (Acknowledgement Slip) */}
                      <td className="px-6 py-4 text-right">
                        {isDownloaded ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 cursor-default select-none">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            Archived
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void downloadInvoice(invoice)}
                            disabled={isDownloading}
                            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs shadow-emerald-600/20 transition hover:from-emerald-700 hover:to-teal-800 hover:shadow-md active:scale-95 disabled:cursor-wait disabled:opacity-60"
                          >
                            {isDownloading ? (
                              <>
                                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                                Downloading…
                              </>
                            ) : (
                              <>
                                <ArrowDownToLine className="h-3.5 w-3.5" />
                                Download PDF
                              </>
                            )}
                          </button>
                        )}
                      </td>

                      {/* Payment Invoice (Uploaded by Management) */}
                      <td className="px-6 py-4 text-right">
                        {isPaymentInvoiceDownloaded ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600 border border-slate-200 cursor-default select-none">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            Downloaded
                          </span>
                        ) : isPaymentInvoiceGenerated ? (
                          <button
                            type="button"
                            onClick={() => void downloadUploadedPaymentInvoice(invoice)}
                            disabled={isDownloadingUploaded}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#031f30] to-[#0680A6] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:brightness-110 hover:shadow-md active:scale-95 disabled:cursor-wait disabled:opacity-60"
                          >
                            {isDownloadingUploaded ? (
                              <>
                                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                                Downloading…
                              </>
                            ) : (
                              <>
                                <ArrowDownToLine className="h-3.5 w-3.5" />
                                Download Payment Invoice
                              </>
                            )}
                          </button>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-500 border border-slate-200">
                            Pending Upload
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
