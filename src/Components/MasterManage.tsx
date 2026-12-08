import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
    Building2,
    Mail,
    RefreshCw,
    Search,
    ShieldCheck,
    UserRound,
    Users,
    Eye,
    EyeOff,
    Copy,
    Check,
    Download,
    ChevronLeft,
    ChevronRight,
    Calendar,
    X,
    Layers,
    Shield,
    AlertCircle
} from 'lucide-react'
import { axios, getAPI_HEADER, API_ENDPOINTS } from '../endpoint'
import { useAuth } from '../useAuth'

export type MasterUser = {
    id: number | string | null
    username: string
    password?: string | null
    created_at: string | null
    activestatus: string | number
    Usertype: string
    EmailID: string
    FirstName: string | null
    LastName: string | null
    CompanyName: string | null
}

export type CategoryTab = 'All' | 'Facilitator' | 'Client' | 'Contributor' | 'Admin'
export type StatusFilter = 'all' | 'active' | 'inactive'
export type SortOption = 'created_desc' | 'created_asc' | 'name_asc' | 'name_desc' | 'username_asc'

const normalize = (value: unknown): string =>
    String(value ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '')

const getCategory = (userType: string): 'Facilitator' | 'Client' | 'Contributor' | 'Admin' | 'Other' => {
    const norm = normalize(userType)
    if (norm.includes('fascilator') || norm.includes('facilitator')) return 'Facilitator'
    if (norm === 'client') return 'Client'
    if (norm.includes('contributor')) return 'Contributor'
    if (norm.includes('admin') || norm.includes('superadmin')) return 'Admin'
    return 'Other'
}

const isActiveUser = (status: string | number | null | undefined): boolean => {
    if (status === null || status === undefined) return false
    const s = String(status).trim().toLowerCase()
    return s === '1' || s === 'true' || s === 'active'
}

const formatDate = (value: string | null | undefined): string => {
    if (!value) return '—'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return String(value)
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    })
}

const formatDateTime = (value: string | null | undefined): string => {
    if (!value) return '—'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return String(value)
    return date.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

const MasterManage: React.FC = () => {
    const { user: currentUser } = useAuth()
    const currentUserType = normalize(currentUser?.Usertype)
    const canUpdateStatus = currentUserType === 'admin' || currentUserType === 'superadmin'

    // Core state
    const [users, setUsers] = useState<MasterUser[]>([])
    const [loading, setLoading] = useState<boolean>(true)
    const [error, setError] = useState<string | null>(null)
    const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null)

    // Filters & Search
    const [selectedCategory, setSelectedCategory] = useState<CategoryTab>('All')
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
    const [search, setSearch] = useState<string>('')
    const [selectedCompany, setSelectedCompany] = useState<string>('all')
    const [sortBy, setSortBy] = useState<SortOption>('created_desc')

    // UI helpers
    const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({})
    const [copiedKey, setCopiedKey] = useState<string | null>(null)
    const [inspectUser, setInspectUser] = useState<MasterUser | null>(null)
    const [statusDrafts, setStatusDrafts] = useState<Record<string, '0' | '1'>>({})
    const [updatingUserIds, setUpdatingUserIds] = useState<Record<string, boolean>>({})
    const [statusUpdateMessage, setStatusUpdateMessage] = useState<string | null>(null)
    const [statusEmailNotification, setStatusEmailNotification] = useState<'sent' | 'failed' | 'not_applicable' | null>(null)

    // Pagination
    const [currentPage, setCurrentPage] = useState<number>(1)
    const [pageSize, setPageSize] = useState<number>(10)

    // Fetch users from API
    const loadUsers = useCallback(async (showLoading = true) => {
        if (showLoading) {
            setLoading(true)
            setError(null)
        }
        try {
            const response = await axios.get(API_ENDPOINTS.MasterManage, {
                headers: getAPI_HEADER(),
            })

            const rawData = response.data?.data ?? response.data
            if (!Array.isArray(rawData)) {
                throw new Error('Unexpected API response structure. Expected array.')
            }

            const safeUsers: MasterUser[] = rawData.map((u: any) => ({
                id: u?.id ?? null,
                username: String(u?.username ?? ''),
                password: u?.password ? String(u.password) : null,
                created_at: u?.created_at ? String(u.created_at) : null,
                activestatus: u?.activestatus ?? '0',
                Usertype: String(u?.Usertype ?? ''),
                EmailID: String(u?.EmailID ?? ''),
                FirstName: u?.FirstName ? String(u.FirstName) : null,
                LastName: u?.LastName ? String(u.LastName) : null,
                CompanyName: u?.CompanyName ? String(u.CompanyName) : null,
            }))

            setUsers(safeUsers)
            setLastRefreshed(new Date())
        } catch (requestError: any) {
            console.error('MasterManage fetch error:', requestError)
            setError(
                requestError?.response?.data?.message ||
                requestError?.message ||
                'Failed to load master user directory.'
            )
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        void loadUsers(true)
    }, [loadUsers])

    // Extract distinct company names
    const companiesList = useMemo(() => {
        const set = new Set<string>()
        users.forEach((u) => {
            if (u.CompanyName?.trim()) set.add(u.CompanyName.trim())
        })
        return Array.from(set).sort((a, b) => a.localeCompare(b))
    }, [users])

    // Filter by category
    const categoryFiltered = useMemo(() => {
        if (selectedCategory === 'All') return users
        return users.filter((u) => getCategory(u.Usertype) === selectedCategory)
    }, [users, selectedCategory])

    // Comprehensive Filter & Search
    const filteredUsers = useMemo(() => {
        const q = search.trim().toLowerCase()

        return categoryFiltered.filter((u) => {
            // Status filter
            const active = isActiveUser(u.activestatus)
            if (statusFilter === 'active' && !active) return false
            if (statusFilter === 'inactive' && active) return false

            // Company filter
            if (selectedCompany !== 'all') {
                if ((u.CompanyName || '').trim() !== selectedCompany) return false
            }

            // Search query filter
            if (!q) return true
            const fullName = [u.FirstName, u.LastName].filter(Boolean).join(' ').toLowerCase()
            return (
                fullName.includes(q) ||
                String(u.id ?? '').toLowerCase().includes(q) ||
                (u.username || '').toLowerCase().includes(q) ||
                (u.EmailID || '').toLowerCase().includes(q) ||
                (u.CompanyName || '').toLowerCase().includes(q) ||
                (u.Usertype || '').toLowerCase().includes(q)
            )
        })
    }, [categoryFiltered, statusFilter, selectedCompany, search])

    // Sorting
    const sortedUsers = useMemo(() => {
        return [...filteredUsers].sort((a, b) => {
            if (sortBy === 'created_desc') {
                const da = a.created_at ? new Date(a.created_at).getTime() : 0
                const db = b.created_at ? new Date(b.created_at).getTime() : 0
                return db - da
            }
            if (sortBy === 'created_asc') {
                const da = a.created_at ? new Date(a.created_at).getTime() : 0
                const db = b.created_at ? new Date(b.created_at).getTime() : 0
                return da - db
            }
            if (sortBy === 'name_asc') {
                const nameA = [a.FirstName, a.LastName].filter(Boolean).join(' ') || a.username
                const nameB = [b.FirstName, b.LastName].filter(Boolean).join(' ') || b.username
                return nameA.localeCompare(nameB)
            }
            if (sortBy === 'name_desc') {
                const nameA = [a.FirstName, a.LastName].filter(Boolean).join(' ') || a.username
                const nameB = [b.FirstName, b.LastName].filter(Boolean).join(' ') || b.username
                return nameB.localeCompare(nameA)
            }
            if (sortBy === 'username_asc') {
                return (a.username || '').localeCompare(b.username || '')
            }
            return 0
        })
    }, [filteredUsers, sortBy])

    // Pagination calculation
    const totalItems = sortedUsers.length
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
    const paginatedUsers = useMemo(() => {
        const start = (currentPage - 1) * pageSize
        return sortedUsers.slice(start, start + pageSize)
    }, [sortedUsers, currentPage, pageSize])

    // Reset page when filters change
    useEffect(() => {
        setCurrentPage(1)
    }, [selectedCategory, statusFilter, selectedCompany, search, pageSize])

    // Category counts
    const stats = useMemo(() => {
        const total = users.length
        const active = users.filter((u) => isActiveUser(u.activestatus)).length
        const inactive = total - active
        const facilitators = users.filter((u) => getCategory(u.Usertype) === 'Facilitator').length
        const clients = users.filter((u) => getCategory(u.Usertype) === 'Client').length
        const contributors = users.filter((u) => getCategory(u.Usertype) === 'Contributor').length
        const admins = users.filter((u) => getCategory(u.Usertype) === 'Admin').length

        return { total, active, inactive, facilitators, clients, contributors, admins }
    }, [users])

    // Clipboard copy helper
    const copyToClipboard = (text: string, key: string) => {
        if (!text) return
        navigator.clipboard.writeText(text)
        setCopiedKey(key)
        setTimeout(() => setCopiedKey(null), 2000)
    }

    // Toggle password visibility
    const togglePasswordVisibility = (id: string) => {
        setRevealedPasswords((prev) => ({ ...prev, [id]: !prev[id] }))
    }

    const updateUserStatus = async (user: MasterUser) => {
        if (user.id === null) return
        const userId = String(user.id)
        const activeStatus = statusDrafts[userId] ?? (isActiveUser(user.activestatus) ? '1' : '0')
        if (activeStatus === (isActiveUser(user.activestatus) ? '1' : '0')) return

        setUpdatingUserIds((previous) => ({ ...previous, [userId]: true }))
        setError(null)
        setStatusUpdateMessage(null)
        setStatusEmailNotification(null)
        try {
            const response = await axios.post(
                API_ENDPOINTS.MasterUserUpdate,
                { id: user.id, activeStatus: Number(activeStatus) },
                { headers: getAPI_HEADER() }
            )
            const updatedStatus = String(response.data?.activeStatus ?? activeStatus)
            setUsers((previous) => previous.map((entry) =>
                String(entry.id) === userId ? { ...entry, activestatus: updatedStatus } : entry
            ))
            setInspectUser((previous) =>
                previous && String(previous.id) === userId
                    ? { ...previous, activestatus: updatedStatus }
                    : previous
            )
            setStatusDrafts((previous) => {
                const next = { ...previous }
                delete next[userId]
                return next
            })
            setStatusUpdateMessage(response.data?.message || 'User status updated successfully.')
            setStatusEmailNotification(response.data?.emailNotification ?? 'not_applicable')
        } catch (requestError: any) {
            console.error('MasterManage status update error:', requestError)
            setError(
                requestError?.response?.data?.message ||
                requestError?.message ||
                'Failed to update user status.'
            )
        } finally {
            setUpdatingUserIds((previous) => ({ ...previous, [userId]: false }))
        }
    }

    // Export to CSV
    const exportToCSV = () => {
        if (sortedUsers.length === 0) return

        const headers = [
            'ID',
            'Username',
            'First Name',
            'Last Name',
            'Email ID',
            'User Type',
            'Company Name',
            'Active Status',
            'Created At',
        ]

        const rows = sortedUsers.map((u) => [
            `"${u.id ?? ''}"`,
            `"${u.username || ''}"`,
            `"${u.FirstName || ''}"`,
            `"${u.LastName || ''}"`,
            `"${u.EmailID || ''}"`,
            `"${u.Usertype || ''}"`,
            `"${u.CompanyName || ''}"`,
            `"${isActiveUser(u.activestatus) ? 'Active' : 'Inactive'}"`,
            `"${u.created_at || ''}"`,
        ])

        const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n')
        const encodedUri = encodeURI(csvContent)
        const link = document.createElement('a')
        link.setAttribute('href', encodedUri)
        link.setAttribute('download', `MasterUsers_${selectedCategory}_${new Date().toISOString().slice(0, 10)}.csv`)
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
    }

    const getFullName = (u: MasterUser) =>
        [u.FirstName, u.LastName].filter(Boolean).join(' ') || u.username || 'Unnamed User'

    const getRoleBadge = (userType: string) => {
        const cat = getCategory(userType)
        if (cat === 'Facilitator') {
            return 'bg-teal-50 text-teal-700 border-teal-200/80 ring-teal-500/10'
        }
        if (cat === 'Client') {
            return 'bg-sky-50 text-sky-700 border-sky-200/80 ring-sky-500/10'
        }
        if (cat === 'Contributor') {
            return 'bg-indigo-50 text-indigo-700 border-indigo-200/80 ring-indigo-500/10'
        }
        if (cat === 'Admin') {
            return 'bg-rose-50 text-rose-700 border-rose-200/80 ring-rose-500/10'
        }
        return 'bg-slate-100 text-slate-700 border-slate-200 ring-slate-500/10'
    }

    return (
        <div className="min-h-screen bg-slate-50/60 ">
            <div className="mx-auto max-w-7xl space-y-6">

                {/* 1. TOP HEADER & CONTROLS */}
                <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="inline-flex items-center gap-2 rounded-full bg-[#0680A6]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#0680A6]">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>Identity & Access Directory</span>
                        </div>
                        <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                            Master User Management
                        </h1>
                        <p className="mt-1 text-xs sm:text-sm text-slate-500">
                            Centralized administration console for facilitators, clients, contributors, and system users.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        {lastRefreshed && (
                            <span className="hidden text-xs text-slate-400 lg:inline-block">
                                Updated {lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                        )}

                        <button
                            type="button"
                            onClick={() => void loadUsers(true)}
                            disabled={loading}
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition-all hover:bg-slate-50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                            title="Refresh Directory"
                        >
                            <RefreshCw className={`h-3.5 w-3.5 text-[#0680A6] ${loading ? 'animate-spin' : ''}`} />
                            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
                        </button>

                        <button
                            type="button"
                            onClick={exportToCSV}
                            disabled={sortedUsers.length === 0}
                            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-slate-800 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                            title="Export Current List to CSV"
                        >
                            <Download className="h-3.5 w-3.5 text-slate-300" />
                            <span>Export CSV</span>
                        </button>
                    </div>
                </header>

                {/* 2. STATS KPI CARDS */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
                    {/* Total */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:shadow-md">
                        <div className="flex items-center justify-between text-slate-500">
                            <span className="text-xs font-bold uppercase tracking-wider">All Accounts</span>
                            <Layers className="h-4 w-4 text-[#0680A6]" />
                        </div>
                        <div className="mt-2 text-2xl font-black text-slate-900">{stats.total}</div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="font-semibold text-emerald-600">{stats.active} active</span>
                            <span>•</span>
                            <span className="font-semibold text-rose-500">{stats.inactive} inactive</span>
                        </div>
                    </div>

                    {/* Facilitators */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:shadow-md">
                        <div className="flex items-center justify-between text-slate-500">
                            <span className="text-xs font-bold uppercase tracking-wider">Facilitators</span>
                            <ShieldCheck className="h-4 w-4 text-teal-600" />
                        </div>
                        <div className="mt-2 text-2xl font-black text-slate-900">{stats.facilitators}</div>
                        <div className="mt-1 text-[11px] text-teal-700 font-medium">Verification Officers</div>
                    </div>

                    {/* Clients */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:shadow-md">
                        <div className="flex items-center justify-between text-slate-500">
                            <span className="text-xs font-bold uppercase tracking-wider">Clients</span>
                            <Building2 className="h-4 w-4 text-sky-600" />
                        </div>
                        <div className="mt-2 text-2xl font-black text-slate-900">{stats.clients}</div>
                        <div className="mt-1 text-[11px] text-sky-700 font-medium">Enterprise Partners</div>
                    </div>

                    {/* Contributors */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:shadow-md">
                        <div className="flex items-center justify-between text-slate-500">
                            <span className="text-xs font-bold uppercase tracking-wider">Contributors</span>
                            <Users className="h-4 w-4 text-indigo-600" />
                        </div>
                        <div className="mt-2 text-2xl font-black text-slate-900">{stats.contributors}</div>
                        <div className="mt-1 text-[11px] text-indigo-700 font-medium">Admins & Users</div>
                    </div>

                    {/* Admins / Internal */}
                    <div className="col-span-2 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:shadow-md sm:col-span-4 lg:col-span-1">
                        <div className="flex items-center justify-between text-slate-500">
                            <span className="text-xs font-bold uppercase tracking-wider">Internal Admin</span>
                            <Shield className="h-4 w-4 text-rose-600" />
                        </div>
                        <div className="mt-2 text-2xl font-black text-slate-900">{stats.admins}</div>
                        <div className="mt-1 text-[11px] text-rose-700 font-medium">System Supervisors</div>
                    </div>
                </div>

                {/* 3. ERROR ALERT BANNER */}
                {error && (
                    <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-xs sm:text-sm text-rose-800 shadow-sm">
                        <div className="flex items-center gap-3">
                            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
                            <span>{error}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => void loadUsers(true)}
                            className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-rose-700 shadow-sm transition hover:bg-rose-100"
                        >
                            Retry
                        </button>
                    </div>
                )}
                {statusUpdateMessage && (
                    <div className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-sm ${
                        statusEmailNotification === 'failed'
                            ? 'border-amber-200 bg-amber-50 text-amber-900'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    }`} role="status" aria-live="polite">
                        <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                            statusEmailNotification === 'failed' ? 'bg-amber-100' : 'bg-emerald-100'
                        }`}>
                            {statusEmailNotification === 'failed'
                                ? <AlertCircle className="h-4 w-4 text-amber-700" />
                                : <Check className="h-4 w-4 text-emerald-700" />}
                        </span>
                        <div>
                            <p className="text-sm font-bold">{statusUpdateMessage}</p>
                            {statusEmailNotification === 'sent' && (
                                <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                                    <Mail className="h-3.5 w-3.5" />
                                    Client notification sent; Worktrail Support was copied.
                                </p>
                            )}
                            {statusEmailNotification === 'failed' && (
                                <p className="mt-1 text-xs font-medium text-amber-800">
                                    The account status changed, but the client notification could not be sent. Check the email service and notify the client manually.
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {/* 4. MAIN CARD: CATEGORY TABS & FILTER CONTROLS */}
                <div className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-6">
                    {/* Category Tabs */}
                    <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-4">
                        {(
                            [
                                { id: 'All', label: 'All Accounts', count: stats.total, icon: Layers },
                                { id: 'Facilitator', label: 'Facilitators', count: stats.facilitators, icon: ShieldCheck },
                                { id: 'Client', label: 'Clients', count: stats.clients, icon: Building2 },
                                { id: 'Contributor', label: 'Contributors', count: stats.contributors, icon: Users },
                                { id: 'Admin', label: 'Admins', count: stats.admins, icon: Shield },
                            ] as const
                        ).map((tab) => {
                            const active = selectedCategory === tab.id
                            const Icon = tab.icon
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setSelectedCategory(tab.id)}
                                    className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition-all ${active
                                            ? 'bg-slate-900 text-white shadow-sm ring-2 ring-slate-900/10'
                                            : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                        }`}
                                >
                                    <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#0680A6]' : 'text-slate-400'}`} />
                                    <span>{tab.label}</span>
                                    <span
                                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${active ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-600'
                                            }`}
                                    >
                                        {tab.count}
                                    </span>
                                </button>
                            )
                        })}
                    </div>

                    {/* Filtering Bar */}
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
                        {/* Search Input */}
                        <div className="relative sm:col-span-2 lg:col-span-5">
                            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search by name, username, email, company..."
                                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-9 text-xs sm:text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-[#0680A6] focus:bg-white focus:ring-4 focus:ring-[#0680A6]/10"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={() => setSearch('')}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                                >
                                    <X className="h-3 w-3" />
                                </button>
                            )}
                        </div>

                        {/* Status Segmented Control */}
                        <div className="flex items-center rounded-xl border border-slate-200 bg-slate-100/80 p-1 sm:col-span-1 lg:col-span-3">
                            {(
                                [
                                    { id: 'all', label: 'All' },
                                    { id: 'active', label: 'Active' },
                                    { id: 'inactive', label: 'Inactive' },
                                ] as const
                            ).map((s) => (
                                <button
                                    key={s.id}
                                    type="button"
                                    onClick={() => setStatusFilter(s.id)}
                                    className={`flex-1 rounded-lg py-1.5 text-xs font-bold capitalize transition ${statusFilter === s.id
                                            ? 'bg-white text-slate-900 shadow-sm'
                                            : 'text-slate-500 hover:text-slate-800'
                                        }`}
                                >
                                    {s.label}
                                </button>
                            ))}
                        </div>

                        {/* Company Dropdown */}
                        <div className="sm:col-span-1 lg:col-span-2">
                            <select
                                value={selectedCompany}
                                onChange={(e) => setSelectedCompany(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 outline-none transition focus:border-[#0680A6] focus:ring-4 focus:ring-[#0680A6]/10"
                            >
                                <option value="all">All Companies</option>
                                {companiesList.map((company) => (
                                    <option key={company} value={company}>
                                        {company}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Sort Dropdown */}
                        <div className="sm:col-span-2 lg:col-span-2">
                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value as SortOption)}
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 outline-none transition focus:border-[#0680A6] focus:ring-4 focus:ring-[#0680A6]/10"
                            >
                                <option value="created_desc">Newest First</option>
                                <option value="created_asc">Oldest First</option>
                                <option value="name_asc">Name (A → Z)</option>
                                <option value="name_desc">Name (Z → A)</option>
                                <option value="username_asc">Username (A → Z)</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* 5. DATA TABLE SECTION */}
                <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
                    {/* Table Subtitle Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/50 px-6 py-4">
                        <div>
                            <h2 className="text-sm font-black text-slate-900">
                                {selectedCategory === 'All' ? 'All User Directory' : `${selectedCategory} Records`}
                            </h2>
                            <p className="text-[11px] text-slate-400">
                                Displaying {filteredUsers.length} matching {filteredUsers.length === 1 ? 'account' : 'accounts'}
                            </p>
                        </div>

                        {/* Page Size Selector */}
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500 font-medium">Rows per page:</span>
                            <select
                                value={pageSize}
                                onChange={(e) => setPageSize(Number(e.target.value))}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 outline-none focus:border-[#0680A6]"
                            >
                                <option value={10}>10</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                            </select>
                        </div>
                    </div>

                    {/* Table Contents */}
                    {loading ? (
                        <div className="py-20 text-center">
                            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-[#0680A6] border-t-transparent" />
                            <p className="mt-3 text-sm font-bold text-slate-700">Loading user records...</p>
                            <p className="text-xs text-slate-400">Fetching live database details from Worktrialusers</p>
                        </div>
                    ) : filteredUsers.length === 0 ? (
                        <div className="py-20 text-center">
                            <UserRound className="mx-auto h-12 w-12 text-slate-300" />
                            <h3 className="mt-3 text-sm font-bold text-slate-800">No matching accounts found</h3>
                            <p className="mt-1 text-xs text-slate-400">
                                Try adjusting your search keywords, clearing status filters, or selecting a different category.
                            </p>
                            {(search || statusFilter !== 'all' || selectedCompany !== 'all') && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch('')
                                        setStatusFilter('all')
                                        setSelectedCompany('all')
                                    }}
                                    className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                                >
                                    Clear All Filters
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
                                        <th className="px-6 py-3.5">ID</th>
                                        <th className="px-6 py-3.5">User Profile</th>
                                        <th className="px-6 py-3.5">Role / Type</th>
                                        <th className="px-6 py-3.5">Company Entity</th>
                                        <th className="px-6 py-3.5">Status</th>
                                        <th className="px-6 py-3.5">Password</th>
                                        <th className="px-6 py-3.5">Created Date</th>
                                        <th className="px-6 py-3.5 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                                    {paginatedUsers.map((user, idx) => {
                                        const active = isActiveUser(user.activestatus)
                                        const fullName = getFullName(user)
                                        const rowKey = user.id !== null
                                            ? String(user.id)
                                            : `${user.username || ''}_${user.EmailID || ''}_${idx}`
                                        const isPasswordRevealed = Boolean(revealedPasswords[rowKey])
                                        const avatarLetter = (user.FirstName?.[0] || user.username?.[0] || 'U').toUpperCase()

                                        return (
                                            <tr key={rowKey} className="group hover:bg-slate-50/70 transition-colors">
                                                <td className="px-6 py-4 font-mono text-xs text-slate-500">
                                                    {user.id ?? '—'}
                                                </td>
                                                {/* Profile & Email */}
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <span
                                                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-xs font-black shadow-inner ${active
                                                                    ? 'bg-gradient-to-tr from-teal-500 to-emerald-400 text-white'
                                                                    : 'bg-slate-200 text-slate-500'
                                                                }`}
                                                        >
                                                            {avatarLetter}
                                                        </span>
                                                        <div className="min-w-0">
                                                            <p className="truncate font-bold text-slate-900 group-hover:text-[#0680A6] transition-colors">
                                                                {fullName}
                                                            </p>
                                                            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                                                                <span className="font-mono text-[11px] text-slate-400">@{user.username}</span>
                                                                {user.EmailID && (
                                                                    <>
                                                                        <span>•</span>
                                                                        <span className="truncate flex items-center gap-1 text-[11px]">
                                                                            <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                                                                            {user.EmailID}
                                                                        </span>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => copyToClipboard(user.EmailID, `email_${rowKey}`)}
                                                                            className="text-slate-300 hover:text-slate-600 transition"
                                                                            title="Copy Email"
                                                                        >
                                                                            {copiedKey === `email_${rowKey}` ? (
                                                                                <Check className="h-3 w-3 text-emerald-500" />
                                                                            ) : (
                                                                                <Copy className="h-3 w-3" />
                                                                            )}
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Role / Usertype */}
                                                <td className="px-6 py-4">
                                                    <span
                                                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-bold tracking-tight shadow-xs ${getRoleBadge(
                                                            user.Usertype
                                                        )}`}
                                                    >
                                                        <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                                                        {user.Usertype || 'Standard'}
                                                    </span>
                                                </td>

                                                {/* Company */}
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2 text-slate-700">
                                                        <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                                        <span className="truncate font-medium text-xs">
                                                            {user.CompanyName || <span className="text-slate-400 italic">Not Assigned</span>}
                                                        </span>
                                                    </div>
                                                </td>

                                                {/* Active Status */}
                                                <td className="px-6 py-4">
                                                    <span
                                                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${active
                                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                                                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                                                            }`}
                                                    >
                                                        <span
                                                            className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                                                                }`}
                                                        />
                                                        {active ? 'Active' : 'Inactive'}
                                                    </span>
                                                </td>

                                                {/* Password Peek & Copy */}
                                                <td className="px-6 py-4">
                                                    {user.password ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="font-mono text-xs text-slate-600 max-w-[110px] truncate">
                                                                {isPasswordRevealed ? user.password : '••••••••'}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() => togglePasswordVisibility(rowKey)}
                                                                className="p-1 text-slate-400 hover:text-slate-700 transition rounded"
                                                                title={isPasswordRevealed ? 'Hide Password' : 'Show Password'}
                                                            >
                                                                {isPasswordRevealed ? (
                                                                    <EyeOff className="h-3.5 w-3.5" />
                                                                ) : (
                                                                    <Eye className="h-3.5 w-3.5" />
                                                                )}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => copyToClipboard(user.password || '', `pwd_${rowKey}`)}
                                                                className="p-1 text-slate-400 hover:text-slate-700 transition rounded"
                                                                title="Copy Password"
                                                            >
                                                                {copiedKey === `pwd_${rowKey}` ? (
                                                                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                                                                ) : (
                                                                    <Copy className="h-3.5 w-3.5" />
                                                                )}
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-slate-400 italic">—</span>
                                                    )}
                                                </td>

                                                {/* Created At */}
                                                <td className="px-6 py-4 text-xs text-slate-500 font-medium">
                                                    <div className="flex items-center gap-1.5">
                                                        <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                                        <span>{formatDate(user.created_at)}</span>
                                                    </div>
                                                </td>

                                                {/* Actions */}
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex flex-col items-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => setInspectUser(user)}
                                                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 hover:text-[#0680A6] transition"
                                                        >
                                                            <span>Inspect</span>
                                                        </button>
                                                        {canUpdateStatus && (
                                                            <div className="flex items-center gap-1.5">
                                                                <select
                                                                    aria-label={`Set status for ${user.username}`}
                                                                    value={statusDrafts[String(user.id)] ?? (active ? '1' : '0')}
                                                                    disabled={user.id === null || Boolean(updatingUserIds[String(user.id)])}
                                                                    onChange={(event) => {
                                                                        const userId = String(user.id)
                                                                        setStatusDrafts((previous) => ({
                                                                            ...previous,
                                                                            [userId]: event.target.value as '0' | '1',
                                                                        }))
                                                                        setStatusUpdateMessage(null)
                                                                    }}
                                                                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
                                                                >
                                                                    <option value="1">Active</option>
                                                                    <option value="0">Inactive</option>
                                                                </select>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => void updateUserStatus(user)}
                                                                    disabled={
                                                                        user.id === null ||
                                                                        Boolean(updatingUserIds[String(user.id)]) ||
                                                                        (statusDrafts[String(user.id)] ?? (active ? '1' : '0')) === (active ? '1' : '0')
                                                                    }
                                                                    className="rounded-lg bg-[#0680A6] px-2.5 py-1 text-xs font-bold text-white transition hover:bg-[#056b8b] disabled:cursor-not-allowed disabled:opacity-40"
                                                                >
                                                                    {updatingUserIds[String(user.id)] ? 'Saving…' : 'Apply'}
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* Table Pagination Footer */}
                    {!loading && sortedUsers.length > 0 && (
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-100 bg-slate-50/40 px-6 py-4 text-xs text-slate-500">
                            <div>
                                Showing{' '}
                                <span className="font-bold text-slate-800">
                                    {Math.min(totalItems, (currentPage - 1) * pageSize + 1)}
                                </span>{' '}
                                to{' '}
                                <span className="font-bold text-slate-800">
                                    {Math.min(totalItems, currentPage * pageSize)}
                                </span>{' '}
                                of <span className="font-bold text-slate-800">{totalItems}</span> users
                            </div>

                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    disabled={currentPage === 1}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 transition"
                                >
                                    <ChevronLeft className="h-3.5 w-3.5" />
                                    <span>Prev</span>
                                </button>

                                <div className="flex items-center gap-1 px-2 font-bold text-slate-700">
                                    <span>Page {currentPage} of {totalPages}</span>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                    disabled={currentPage === totalPages}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 transition"
                                >
                                    <span>Next</span>
                                    <ChevronRight className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        </div>
                    )}
                </section>

                {/* 6. INSPECT USER PROFILE MODAL */}
                {inspectUser && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
                        <div className="relative w-full max-w-lg rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
                            {/* Close Button */}
                            <button
                                type="button"
                                onClick={() => setInspectUser(null)}
                                className="absolute right-5 top-5 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                            >
                                <X className="h-4 w-4" />
                            </button>

                            {/* Modal Header */}
                            <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
                                <div
                                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-lg font-black text-white shadow-md ${isActiveUser(inspectUser.activestatus)
                                            ? 'bg-gradient-to-tr from-teal-500 to-emerald-400'
                                            : 'bg-slate-400'
                                        }`}
                                >
                                    {(inspectUser.FirstName?.[0] || inspectUser.username?.[0] || 'U').toUpperCase()}
                                </div>
                                <div className="min-w-0 pr-6">
                                    <h3 className="truncate text-lg font-black text-slate-900">
                                        {getFullName(inspectUser)}
                                    </h3>
                                    <p className="font-mono text-xs text-slate-500">@{inspectUser.username}</p>
                                    <div className="mt-1.5 flex items-center gap-2">
                                        <span
                                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${getRoleBadge(
                                                inspectUser.Usertype
                                            )}`}
                                        >
                                            {inspectUser.Usertype}
                                        </span>
                                        <span
                                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${isActiveUser(inspectUser.activestatus)
                                                    ? 'bg-emerald-50 text-emerald-700'
                                                    : 'bg-slate-100 text-slate-600'
                                                }`}
                                        >
                                            {isActiveUser(inspectUser.activestatus) ? 'Active' : 'Inactive'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Modal Body / User Details Grid */}
                            <div className="mt-5 space-y-4 text-xs">
                                {/* User ID */}
                                <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5">
                                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                        User ID
                                    </div>
                                    <div className="mt-1 font-mono font-semibold text-slate-800">
                                        {inspectUser.id ?? 'Not specified'}
                                    </div>
                                </div>

                                {/* Email */}
                                <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5">
                                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                        Email Address
                                    </div>
                                    <div className="mt-1 flex items-center justify-between">
                                        <span className="font-semibold text-slate-800 break-all">
                                            {inspectUser.EmailID || 'Not specified'}
                                        </span>
                                        {inspectUser.EmailID && (
                                            <button
                                                type="button"
                                                onClick={() => copyToClipboard(inspectUser.EmailID, 'inspect_email')}
                                                className="p-1 text-slate-400 hover:text-slate-700 transition"
                                                title="Copy Email"
                                            >
                                                {copiedKey === 'inspect_email' ? (
                                                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                                                ) : (
                                                    <Copy className="h-3.5 w-3.5" />
                                                )}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Company Name */}
                                <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5">
                                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                        Organization / Company
                                    </div>
                                    <div className="mt-1 font-semibold text-slate-800">
                                        {inspectUser.CompanyName || 'No company assigned'}
                                    </div>
                                </div>

                                {/* Password / Credentials */}
                                <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5">
                                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                        Account Password
                                    </div>
                                    <div className="mt-1 flex items-center justify-between">
                                        <span className="font-mono font-semibold text-slate-800">
                                            {revealedPasswords['inspect'] ? inspectUser.password : '••••••••••••'}
                                        </span>
                                        <div className="flex items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => togglePasswordVisibility('inspect')}
                                                className="rounded p-1 text-slate-400 hover:text-slate-700 transition"
                                            >
                                                {revealedPasswords['inspect'] ? (
                                                    <EyeOff className="h-3.5 w-3.5" />
                                                ) : (
                                                    <Eye className="h-3.5 w-3.5" />
                                                )}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => copyToClipboard(inspectUser.password || '', 'inspect_pwd')}
                                                className="rounded p-1 text-slate-400 hover:text-slate-700 transition"
                                            >
                                                {copiedKey === 'inspect_pwd' ? (
                                                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                                                ) : (
                                                    <Copy className="h-3.5 w-3.5" />
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* Creation Timestamp */}
                                <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5">
                                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                        Record Creation Date
                                    </div>
                                    <div className="mt-1 font-semibold text-slate-800">
                                        {formatDateTime(inspectUser.created_at)}
                                    </div>
                                </div>
                            </div>

                            {/* Modal Footer */}
                            <div className="mt-6 flex justify-end">
                                <button
                                    type="button"
                                    onClick={() => setInspectUser(null)}
                                    className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-slate-800 transition"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                )}

            </div>
        </div>
    )
}

export default MasterManage
