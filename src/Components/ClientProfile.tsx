import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
  Building2,
  CheckCircle2,
  Download,
  Eye,
  FileBadge2,
  Globe,
  Hash,
  Mail,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  User as UserIcon,
  X,
} from 'lucide-react'
import { useAuth } from '../useAuth'
import { formatRoleBadge } from '../auth-context'
import { API_ENDPOINTS, getAPI_HEADER } from '../endpoint'
import { getLogoImageData, type LogoImageData } from './pdf-utils'

type ClientProfileRow = {
  id: number
  username: string | null
  EmailID: string | null
  FirstName: string | null
  LastName: string | null
  CompanyName: string | null
  CompanyCode: string | null
  GSTNumber: string | null
  Address: string | null
  City: string | null
  State: string | null
  Country: string | null
  ZIPcode: string | null
  Usertype: string | null
  activestatus: number | boolean | string | null
  created_at: string | null
}

type ToastState = { text: string; type: 'success' | 'error' | 'info' } | null

const CLIENT_TYPE_FILTERS = ['All', 'Client', 'InternalClient', 'InternetClient'] as const
type ClientTypeFilter = (typeof CLIENT_TYPE_FILTERS)[number]

const displayValue = (value: string | null | undefined, fallback = '—') => {
  const trimmed = String(value ?? '').trim()
  return trimmed.length > 0 ? trimmed : fallback
}

const isActiveAccount = (status: ClientProfileRow['activestatus']) => {
  if (typeof status === 'boolean') return status
  if (typeof status === 'number') return status === 1
  const normalized = String(status ?? '').trim().toLowerCase()
  return normalized === '1' || normalized === 'true' || normalized === 'active'
}

const formatDateTime = (value: string | null | undefined) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

const formatDateOnly = (value: string | null | undefined) => {
  if (!value) return 'N/A'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'N/A'
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date)
}

const pdfSafeText = (value: unknown, fallback = 'N/A') => {
  const cleaned = String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return cleaned || fallback
}

const pdfEscape = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')

const wrapText = (text: string, maxChars: number): string[] => {
  const safe = pdfSafeText(text, 'N/A')
  if (safe.length <= maxChars) return [safe]
  const words = safe.split(' ')
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    if (!current) {
      if (word.length <= maxChars) {
        current = word
      } else {
        for (let i = 0; i < word.length; i += maxChars) {
          lines.push(word.slice(i, i + maxChars))
        }
      }
    } else if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`
    } else {
      lines.push(current)
      if (word.length <= maxChars) {
        current = word
      } else {
        current = ''
        for (let i = 0; i < word.length; i += maxChars) {
          lines.push(word.slice(i, i + maxChars))
        }
      }
    }
  }
  if (current) lines.push(current)
  return lines.length > 0 ? lines : ['N/A']
}

const sanitizeFilenamePart = (value: string | null | undefined) =>
  String(value ?? 'client')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'client'

/**
 * Generates an A4 corporate PDF summarizing all fields shown in Profile.tsx.
 */
function buildClientProfilePdf(profile: ClientProfileRow, logo: LogoImageData | null): Uint8Array {
  const PAGE_W = 595
  const PAGE_H = 842
  const MARGIN_X = 40
  const CONTENT_W = PAGE_W - MARGIN_X * 2
  const ops: string[] = []

  const addText = (
    text: string,
    x: number,
    y: number,
    size: number,
    font: 'F1' | 'F2' = 'F1',
    rgb: [number, number, number] = [0.06, 0.09, 0.16],
  ) => {
    ops.push(
      `BT /${font} ${size} Tf ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${pdfEscape(text)}) Tj ET`,
    )
  }

  const addRightText = (
    text: string,
    rightX: number,
    y: number,
    size: number,
    font: 'F1' | 'F2' = 'F1',
    rgb: [number, number, number] = [0.06, 0.09, 0.16],
  ) => {
    const approxWidth = text.length * size * (font === 'F2' ? 0.53 : 0.49)
    addText(text, Math.max(MARGIN_X, rightX - approxWidth), y, size, font, rgb)
  }

  const fillRect = (x: number, y: number, w: number, h: number, rgb: [number, number, number]) => {
    ops.push(`${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`)
  }

  const strokeRect = (x: number, y: number, w: number, h: number, rgb: [number, number, number], lw = 0.75) => {
    ops.push(
      `${lw.toFixed(2)} w ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} RG ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`,
    )
  }

  const drawLine = (x1: number, y1: number, x2: number, y2: number, rgb: [number, number, number], lw = 0.75) => {
    ops.push(
      `${lw.toFixed(2)} w ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`,
    )
  }

  // Page background & top brand header
  fillRect(0, 0, PAGE_W, PAGE_H, [1, 1, 1])
  fillRect(0, PAGE_H - 94, PAGE_W, 94, [0.02, 0.17, 0.27])
  fillRect(0, PAGE_H - 98, PAGE_W, 4, [0.024, 0.502, 0.651])

  let titleStartX = MARGIN_X
  if (logo && logo.width > 0 && logo.height > 0) {
    const logoH = 38
    const logoW = Math.min(120, (logo.width / logo.height) * logoH)
    const logoY = PAGE_H - 66
    fillRect(MARGIN_X - 4, logoY - 4, logoW + 8, logoH + 8, [1, 1, 1])
    ops.push(`q ${logoW.toFixed(2)} 0 0 ${logoH.toFixed(2)} ${MARGIN_X.toFixed(2)} ${logoY.toFixed(2)} cm /Im1 Do Q`)
    titleStartX = MARGIN_X + logoW + 18
  }

  addText('CLIENT PROFILE DOSSIER', titleStartX, PAGE_H - 42, 18, 'F2', [1, 1, 1])
  addText('Worktrail Verification Portal - Client Account & GST Record', titleStartX, PAGE_H - 60, 9.5, 'F1', [0.78, 0.9, 0.96])

  const generatedLabel = `Generated: ${formatDateOnly(new Date().toISOString())}`
  addRightText(generatedLabel, PAGE_W - MARGIN_X, PAGE_H - 42, 9, 'F1', [0.85, 0.93, 0.97])
  addRightText(`Record ID: WT-${profile.id}`, PAGE_W - MARGIN_X, PAGE_H - 58, 9, 'F2', [1, 1, 1])

  // Summary banner card
  const fullName = pdfSafeText(`${profile.FirstName ?? ''} ${profile.LastName ?? ''}`.trim(), 'Client User')
  const companyLabel = pdfSafeText(profile.CompanyName, 'N/A')
  const gstLabel = pdfSafeText(profile.GSTNumber, 'N/A')
  const roleLabel = pdfSafeText(formatRoleBadge(profile.Usertype || 'Client'))
  const statusLabel = isActiveAccount(profile.activestatus) ? 'Active' : 'Inactive'

  const bannerTop = PAGE_H - 116
  const bannerH = 68
  fillRect(MARGIN_X, bannerTop - bannerH, CONTENT_W, bannerH, [0.953, 0.976, 0.992])
  strokeRect(MARGIN_X, bannerTop - bannerH, CONTENT_W, bannerH, [0.80, 0.87, 0.92], 0.9)

  addText(fullName, MARGIN_X + 16, bannerTop - 24, 14, 'F2', [0.04, 0.14, 0.24])
  addText(`${companyLabel}   |   ${pdfSafeText(profile.EmailID)}`, MARGIN_X + 16, bannerTop - 42, 9.5, 'F1', [0.30, 0.38, 0.48])
  addText(`GSTIN: ${gstLabel}   |   Code: ${pdfSafeText(profile.CompanyCode)}`, MARGIN_X + 16, bannerTop - 57, 9, 'F2', [0.024, 0.502, 0.651])

  // Role & Status badges on the right of summary banner
  addRightText(`Role: ${roleLabel}`, PAGE_W - MARGIN_X - 16, bannerTop - 26, 9.5, 'F2', [0.024, 0.502, 0.651])
  addRightText(
    `Status: ${statusLabel}`,
    PAGE_W - MARGIN_X - 16,
    bannerTop - 44,
    9.5,
    'F2',
    isActiveAccount(profile.activestatus) ? [0.04, 0.48, 0.28] : [0.70, 0.20, 0.20],
  )

  let cursorY = bannerTop - bannerH - 22

  const drawSection = (
    sectionNumber: string,
    title: string,
    rows: Array<{ label: string; value: string; wrap?: boolean }>,
  ) => {
    const sectionHeaderH = 26
    fillRect(MARGIN_X, cursorY - sectionHeaderH, CONTENT_W, sectionHeaderH, [0.024, 0.502, 0.651])
    addText(`${sectionNumber}  ${title.toUpperCase()}`, MARGIN_X + 12, cursorY - 17, 10, 'F2', [1, 1, 1])
    cursorY -= sectionHeaderH

    const labelColW = 165
    const valueX = MARGIN_X + labelColW + 14
    const maxValueChars = 56

    rows.forEach((row, index) => {
      const lines = row.wrap ? wrapText(row.value, maxValueChars) : [pdfSafeText(row.value)]
      const rowH = Math.max(24, lines.length * 13 + 11)
      const rowBottom = cursorY - rowH

      fillRect(MARGIN_X, rowBottom, CONTENT_W, rowH, index % 2 === 0 ? [1, 1, 1] : [0.975, 0.985, 0.992])
      strokeRect(MARGIN_X, rowBottom, CONTENT_W, rowH, [0.87, 0.90, 0.94], 0.5)
      drawLine(MARGIN_X + labelColW, rowBottom, MARGIN_X + labelColW, cursorY, [0.87, 0.90, 0.94], 0.5)

      addText(pdfSafeText(row.label), MARGIN_X + 12, cursorY - 16, 9, 'F2', [0.35, 0.42, 0.50])
      lines.forEach((line, lineIdx) => {
        addText(line, valueX, cursorY - 16 - lineIdx * 13, 9.5, 'F1', [0.08, 0.12, 0.19])
      })

      cursorY = rowBottom
    })

    cursorY -= 18
  }

  drawSection('01', 'Personal & Account Information', [
    { label: 'First Name', value: pdfSafeText(profile.FirstName) },
    { label: 'Last Name', value: pdfSafeText(profile.LastName) },
    { label: 'Email ID', value: pdfSafeText(profile.EmailID) },
    { label: 'Username', value: pdfSafeText(profile.username) },
    { label: 'Usertype', value: pdfSafeText(profile.Usertype) },
    { label: 'Account Status', value: statusLabel },
    { label: 'Registered On', value: pdfSafeText(formatDateOnly(profile.created_at)) },
  ])

  drawSection('02', 'Company & Tax Profile', [
    { label: 'Company Name', value: pdfSafeText(profile.CompanyName), wrap: true },
    { label: 'Company Code', value: pdfSafeText(profile.CompanyCode) },
    { label: 'GST Number', value: pdfSafeText(profile.GSTNumber) },
  ])

  drawSection('03', 'Registered Address & Location', [
    { label: 'Street Address', value: pdfSafeText(profile.Address), wrap: true },
    { label: 'City', value: pdfSafeText(profile.City) },
    { label: 'State', value: pdfSafeText(profile.State) },
    { label: 'Country', value: pdfSafeText(profile.Country) },
    { label: 'ZIP / Postal Code', value: pdfSafeText(profile.ZIPcode) },
  ])

  // Footer
  drawLine(MARGIN_X, 46, PAGE_W - MARGIN_X, 46, [0.82, 0.86, 0.90], 0.7)
  addText('Worktrail Background Verification Portal - Confidential Client Profile Export', MARGIN_X, 30, 8, 'F1', [0.45, 0.52, 0.60])
  addRightText('Page 1 of 1', PAGE_W - MARGIN_X, 30, 8, 'F2', [0.35, 0.42, 0.50])

  const contentBytes = new TextEncoder().encode(ops.join('\n'))
  const encoder = new TextEncoder()
  const chunks: Uint8Array[] = []
  const offsets: number[] = [0]
  let totalBytes = 0

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes)
    totalBytes += bytes.length
  }

  const pushText = (text: string) => pushBytes(encoder.encode(text))

  pushText('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n')

  const startObj = (objNum: number) => {
    offsets[objNum] = totalBytes
    pushText(`${objNum} 0 obj\n`)
  }

  // 1: Catalog, 2: Pages, 3: Page, 4: Helvetica, 5: Helvetica-Bold, 6: Content, 7?: Image
  startObj(1)
  pushText('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')

  startObj(2)
  pushText('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n')

  const xObjectEntry = logo ? ' /XObject << /Im1 7 0 R >>' : ''
  startObj(3)
  pushText(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >>${xObjectEntry} >> /Contents 6 0 R >>\nendobj\n`,
  )

  startObj(4)
  pushText('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n')

  startObj(5)
  pushText('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n')

  startObj(6)
  pushText(`<< /Length ${contentBytes.length} >>\nstream\n`)
  pushBytes(contentBytes)
  pushText('\nendstream\nendobj\n')

  if (logo) {
    startObj(7)
    pushText(
      `<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.bytes.length} >>\nstream\n`,
    )
    pushBytes(logo.bytes)
    pushText('\nendstream\nendobj\n')
  }

  const totalObjects = logo ? 7 : 6
  const xrefStart = totalBytes
  pushText(`xref\n0 ${totalObjects + 1}\n0000000000 65535 f \n`)
  for (let i = 1; i <= totalObjects; i += 1) {
    pushText(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  }
  pushText(`trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`)

  const result = new Uint8Array(totalBytes)
  let pos = 0
  for (const chunk of chunks) {
    result.set(chunk, pos)
    pos += chunk.length
  }
  return result
}

export default function ClientProfile() {
  const { user } = useAuth()
  const roleNorm = String(user?.Usertype || '').toLowerCase().trim().replace(/[\s_-]+/g, '')
  const canAccess = roleNorm === 'management' || roleNorm === 'superadmin'

  const [profiles, setProfiles] = useState<ClientProfileRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [usertypeFilter, setUsertypeFilter] = useState<ClientTypeFilter>('All')
  const [currentPage, setCurrentPage] = useState(1)
  const [downloadingId, setDownloadingId] = useState<number | null>(null)
  const [selectedProfile, setSelectedProfile] = useState<ClientProfileRow | null>(null)
  const [toast, setToast] = useState<ToastState>(null)

  const pageSize = 15

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ text, type })
    window.setTimeout(() => setToast(null), 4000)
  }, [])

  useEffect(() => {
    if (!canAccess) return
    let active = true
    axios
      .get<{ profiles?: ClientProfileRow[] }>(API_ENDPOINTS.managementClientProfiles, {
        headers: getAPI_HEADER(),
      })
      .then((res) => {
        if (!active) return
        setProfiles(Array.isArray(res.data?.profiles) ? res.data.profiles : [])
        setError('')
      })
      .catch((err: unknown) => {
        if (!active) return
        const msg =
          axios.isAxiosError(err) && typeof err.response?.data?.message === 'string'
            ? err.response.data.message
            : 'Failed to load client profiles.'
        setError(msg)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [canAccess])

  const handleRefresh = useCallback(async () => {
    if (!canAccess) return
    setLoading(true)
    setError('')
    try {
      const res = await axios.get<{ profiles?: ClientProfileRow[] }>(
        API_ENDPOINTS.managementClientProfiles,
        { headers: getAPI_HEADER() },
      )
      setProfiles(Array.isArray(res.data?.profiles) ? res.data.profiles : [])
      showToast('Client profiles refreshed.', 'success')
    } catch (err: unknown) {
      const msg =
        axios.isAxiosError(err) && typeof err.response?.data?.message === 'string'
          ? err.response.data.message
          : 'Failed to load client profiles.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [canAccess, showToast])

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return profiles.filter((row) => {
      if (usertypeFilter !== 'All') {
        const rowRole = String(row.Usertype || '').trim().toLowerCase()
        if (rowRole !== usertypeFilter.toLowerCase()) return false
      }
      if (!q) return true
      return [
        row.EmailID,
        row.FirstName,
        row.LastName,
        `${row.FirstName ?? ''} ${row.LastName ?? ''}`,
        row.CompanyName,
        row.CompanyCode,
        row.GSTNumber,
        row.Address,
        row.City,
        row.State,
        row.Country,
        row.ZIPcode,
        row.Usertype,
      ].some((field) => String(field ?? '').toLowerCase().includes(q))
    })
  }, [profiles, searchQuery, usertypeFilter])

  const summaryStats = useMemo(() => {
    const activeCount = profiles.filter((p) => isActiveAccount(p.activestatus)).length
    const distinctCompanies = new Set(
      profiles.map((p) => String(p.CompanyName || '').trim().toLowerCase()).filter(Boolean),
    ).size
    const distinctStates = new Set(
      profiles.map((p) => String(p.State || '').trim().toLowerCase()).filter(Boolean),
    ).size
    return {
      total: profiles.length,
      active: activeCount,
      companies: distinctCompanies,
      states: distinctStates,
    }
  }, [profiles])

  const totalPages = Math.max(1, Math.ceil(filteredProfiles.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedProfiles = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredProfiles.slice(start, start + pageSize)
  }, [filteredProfiles, safePage])

  const handleDownloadPdf = useCallback(
    async (profile: ClientProfileRow) => {
      setDownloadingId(profile.id)
      try {
        const logo = await getLogoImageData()
        const pdfBytes = buildClientProfilePdf(profile, logo)
        const copy = new Uint8Array(pdfBytes.length)
        copy.set(pdfBytes)
        const blob = new Blob([copy], { type: 'application/pdf' })
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        const namePart = sanitizeFilenamePart(profile.CompanyName || profile.EmailID)
        anchor.href = url
        anchor.download = `Client-Profile-${namePart}.pdf`
        document.body.appendChild(anchor)
        anchor.click()
        document.body.removeChild(anchor)
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        showToast(`Downloaded profile PDF for ${displayValue(profile.CompanyName, displayValue(profile.EmailID))}.`, 'success')
      } catch (err: unknown) {
        console.error('Client profile PDF export error:', err)
        showToast('Failed to generate profile PDF.', 'error')
      } finally {
        setDownloadingId(null)
      }
    },
    [showToast],
  )

  if (!canAccess) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center shadow-sm">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-amber-600" />
        <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
        <p className="mt-1 text-sm text-slate-600">
          Client Profile directory is accessible only to Management and Superadmin users.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#072B42] via-[#065173] to-[#0680A6] p-6 sm:p-8 text-white shadow-lg">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-cyan-100 backdrop-blur-sm">
              <UserCheck className="h-3.5 w-3.5" />
              Management Directory
            </div>
            <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight">
              Client Profile
            </h1>
            <p className="mt-1 text-sm text-cyan-100/90 max-w-2xl">
              Registered GST-verified client accounts with company details, registered billing address, and one-click PDF profile export.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 self-start md:self-auto rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/25 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Profiles
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-sm ${
            toast.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : toast.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-cyan-200 bg-cyan-50 text-cyan-800'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast.text}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              GST Client Profiles
            </span>
            <UserCheck className="h-5 w-5 text-[#0680A6]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{summaryStats.total}</p>
          <p className="mt-1 text-xs text-slate-500">Clients with valid GST numbers</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Active Accounts
            </span>
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{summaryStats.active}</p>
          <p className="mt-1 text-xs text-slate-500">Enabled portal client logins</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Distinct Companies
            </span>
            <Building2 className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{summaryStats.companies}</p>
          <p className="mt-1 text-xs text-slate-500">Verified corporate entities</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              States Covered
            </span>
            <MapPin className="h-5 w-5 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{summaryStats.states}</p>
          <p className="mt-1 text-xs text-slate-500">Unique registered states</p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setCurrentPage(1)
              }}
              placeholder="Search by email, name, company, code, GST, or city..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-[#0680A6] focus:bg-white focus:ring-4 focus:ring-[#0680A6]/10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {CLIENT_TYPE_FILTERS.map((typeOption) => {
              const active = usertypeFilter === typeOption
              return (
                <button
                  key={typeOption}
                  type="button"
                  onClick={() => {
                    setUsertypeFilter(typeOption)
                    setCurrentPage(1)
                  }}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-[#0680A6] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {typeOption === 'All' ? 'All Client Types' : formatRoleBadge(typeOption)}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* Client Profile Table */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3.5 whitespace-nowrap">Download Profile</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Email ID</th>
                <th className="px-4 py-3.5 whitespace-nowrap">First Name</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Last Name</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Company Name</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Company Code</th>
                <th className="px-4 py-3.5 whitespace-nowrap">GST Number</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Usertype</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Address</th>
                <th className="px-4 py-3.5 whitespace-nowrap">City</th>
                <th className="px-4 py-3.5 whitespace-nowrap">State</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Country</th>
                <th className="px-4 py-3.5 whitespace-nowrap">ZIP Code</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={13} className="px-6 py-16 text-center">
                    <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#0680A6] border-t-transparent" />
                    <p className="mt-3 text-sm font-semibold text-slate-600">
                      Loading verified client profiles...
                    </p>
                  </td>
                </tr>
              ) : paginatedProfiles.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-6 py-14 text-center text-sm text-slate-500">
                    No client profiles with GST numbers match your current filter.
                  </td>
                </tr>
              ) : (
                paginatedProfiles.map((row) => (
                  <tr key={row.id} className="transition hover:bg-slate-50/80">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(row)}
                          disabled={downloadingId === row.id}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0680A6] px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#056988] disabled:opacity-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {downloadingId === row.id ? 'Generating...' : 'Download Profile'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedProfile(row)}
                          title="View full profile card"
                          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:border-[#0680A6] hover:text-[#0680A6]"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {displayValue(row.EmailID)}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {displayValue(row.FirstName)}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {displayValue(row.LastName)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                      {displayValue(row.CompanyName)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {displayValue(row.CompanyCode)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-lg bg-cyan-50 px-2.5 py-1 font-mono text-xs font-bold text-[#066584] ring-1 ring-cyan-200">
                        {displayValue(row.GSTNumber)}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {formatRoleBadge(row.Usertype || 'Client')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs truncate" title={displayValue(row.Address, '')}>
                      {displayValue(row.Address)}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {displayValue(row.City)}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {displayValue(row.State)}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {displayValue(row.Country)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {displayValue(row.ZIPcode)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!loading && filteredProfiles.length > 0 && (
          <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-medium text-slate-600">
              Showing {(safePage - 1) * pageSize + 1}–
              {Math.min(safePage * pageSize, filteredProfiles.length)} of {filteredProfiles.length} client profiles
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs font-semibold text-slate-600">
                Page {safePage} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Profile Detail Preview Modal (mirrors Profile.tsx sections) */}
      {selectedProfile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="client-profile-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#0680A6]">
                  Client Profile Details
                </p>
                <h2 id="client-profile-modal-title" className="text-lg font-extrabold text-slate-900">
                  {displayValue(`${selectedProfile.FirstName ?? ''} ${selectedProfile.LastName ?? ''}`.trim(), displayValue(selectedProfile.EmailID))}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(selectedProfile)}
                  disabled={downloadingId === selectedProfile.id}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0680A6] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#056988] disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {downloadingId === selectedProfile.id ? 'Generating...' : 'Download PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedProfile(null)}
                  className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Close modal"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-6 p-6">
              {/* Section 1: Personal & Account */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5">
                <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
                  <UserIcon className="h-4 w-4 text-[#0680A6]" />
                  Personal &amp; Account Information
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">First Name</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{displayValue(selectedProfile.FirstName)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Last Name</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{displayValue(selectedProfile.LastName)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Mail className="h-3 w-3" /> Email ID
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{displayValue(selectedProfile.EmailID)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Usertype &amp; Status</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {formatRoleBadge(selectedProfile.Usertype || 'Client')} ·{' '}
                      <span className={isActiveAccount(selectedProfile.activestatus) ? 'text-emerald-600' : 'text-rose-600'}>
                        {isActiveAccount(selectedProfile.activestatus) ? 'Active' : 'Inactive'}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Username</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{displayValue(selectedProfile.username)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Created On</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{formatDateTime(selectedProfile.created_at)}</p>
                  </div>
                </div>
              </div>

              {/* Section 2: Company & Tax Profile */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5">
                <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Building2 className="h-4 w-4 text-[#0680A6]" />
                  Company &amp; Tax Information
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Company Name</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{displayValue(selectedProfile.CompanyName)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Hash className="h-3 w-3" /> Company Code
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold text-slate-900">{displayValue(selectedProfile.CompanyCode)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <FileBadge2 className="h-3 w-3" /> GST Number
                    </p>
                    <p className="mt-1 font-mono text-sm font-bold text-[#066584]">{displayValue(selectedProfile.GSTNumber)}</p>
                  </div>
                </div>
              </div>

              {/* Section 3: Registered Address Details */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5">
                <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
                  <MapPin className="h-4 w-4 text-[#0680A6]" />
                  Address &amp; Location Details
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Address</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{displayValue(selectedProfile.Address)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">City</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{displayValue(selectedProfile.City)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">State</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{displayValue(selectedProfile.State)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Globe className="h-3 w-3" /> Country
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{displayValue(selectedProfile.Country)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">ZIP / Postal Code</p>
                    <p className="mt-1 font-mono text-sm font-semibold text-slate-900">{displayValue(selectedProfile.ZIPcode)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
