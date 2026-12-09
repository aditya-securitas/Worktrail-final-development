import { createContext } from 'react'

export type AuthUser = {
  id?: number
  username?: string
  FirstName?: string
  LastName?: string
  CompanyName?: string
  CompanyCode?: string
  GSTNumber?: string
  Address?: string
  City?: string
  State?: string
  Country?: string
  ZIPcode?: string
  hasPassword?: boolean
  password?: string
  created_at?: string
  activestatus: string
  EmailID: string
  Usertype: 'Superadmin' | 'Management' | 'Admin' | 'Fascilator' | 'Contributor' | 'Client' | 'ContributorAdmin' | 'ContributorUser' | 'InternalClient' | 'InternetClient' | string
  UserMasterID?: number
  OrgMasterID?: number
}

export const PROFILE_COMPLETION_FIELDS = [
  'FirstName',
  'LastName',
  'EmailID',
  'password',
  'CompanyName',
  'CompanyCode',
  'GSTNumber',
  'Address',
  'City',
  'State',
  'Country',
  'ZIPcode',
] as const

export const PROFILE_COMPLETION_PROMPT_KEY = 'worktrail_profile_prompt_pending'

export const PROFILE_FIELD_LABELS: Record<(typeof PROFILE_COMPLETION_FIELDS)[number], string> = {
  FirstName: 'First Name',
  LastName: 'Last Name',
  EmailID: 'Email ID',
  password: 'Password',
  CompanyName: 'Company Name',
  CompanyCode: 'Company Code',
  GSTNumber: 'GST Number',
  Address: 'Address',
  City: 'City',
  State: 'State',
  Country: 'Country',
  ZIPcode: 'ZIP Code',
}

export function getMissingProfileFields(
  profile: Record<string, any> | null | undefined,
): Array<{ key: (typeof PROFILE_COMPLETION_FIELDS)[number]; label: string }> {
  if (!profile) {
    return PROFILE_COMPLETION_FIELDS.map((key) => ({ key, label: PROFILE_FIELD_LABELS[key] }))
  }

  const missing: Array<{ key: (typeof PROFILE_COMPLETION_FIELDS)[number]; label: string }> = []
  for (const key of PROFILE_COMPLETION_FIELDS) {
    if (key === 'password') {
      const hasPwd = profile.hasPassword === true || String(profile.password ?? '').trim().length > 0
      if (!hasPwd) {
        missing.push({ key, label: PROFILE_FIELD_LABELS[key] })
      }
      continue
    }
    if (String(profile[key] ?? '').trim().length === 0) {
      missing.push({ key, label: PROFILE_FIELD_LABELS[key] })
    }
  }
  return missing
}

export function getProfileCompletion(profile: Record<string, any> | null | undefined): {
  percentage: number
  completed: number
  total: number
} {
  const total = PROFILE_COMPLETION_FIELDS.length
  if (!profile) return { percentage: 0, completed: 0, total }

  let completed = 0
  for (const key of PROFILE_COMPLETION_FIELDS) {
    if (key === 'password') {
      if (profile.hasPassword === true || String(profile.password ?? '').trim().length > 0) {
        completed += 1
      }
      continue
    }
    if (String(profile[key] ?? '').trim().length > 0) {
      completed += 1
    }
  }

  return {
    percentage: Math.round((completed / total) * 100),
    completed,
    total,
  }
}

export function formatRoleBadge(role: string): string {
  const norm = role.toLowerCase().trim().replace(/[\s_-]+/g, '')
  if (norm === 'fascilator' || norm === 'facilitator') return 'Facilitator'
  if (norm === 'superadmin') return 'Superadmin'
  if (norm === 'contributoradmin') return 'Contributor Admin'
  if (norm === 'contributoruser') return 'Contributor User'
  if (norm === 'internalclient') return 'Internal Client'
  if (norm === 'internetclient') return 'Internet Client'
  return role || 'User'
}

export type MenuRoute = {
  Sno?: number
  Usertype?: 'Superadmin' | 'Management' | 'Admin' | 'Fascilator' | 'Contributor' | 'Client' | 'ContributorAdmin' | 'ContributorUser' | 'InternalClient' | 'InternetClient' | string
  Route: string
  components: string
  children?: MenuRoute[]
  submenu?: MenuRoute[]
}

// Session Constants (10 minutes inactivity timeout)
export const SESSION_TIMEOUT_MS = 10 * 60 * 1000 // 10 minutes = 600,000 ms
export const SESSION_WARNING_MS = 60 * 1000     // 60 seconds warning before timeout
export const USER_STORAGE_KEY = 'worktrail_user'
export const TOKEN_STORAGE_KEY = 'worktrail_token'
export const LAST_ACTIVITY_KEY = 'worktrail_last_activity'
export const SESSION_EXPIRED_KEY = 'worktrail_session_expired'

/**
 * Safely parses the JSON payload from a JWT token without external libraries
 */
export function parseJwtPayload(token: string | null | undefined): Record<string, any> | null {
  if (!token || typeof token !== 'string') return null
  try {
    const parts = token.split('.')
    if (parts.length < 2) return null
    const base64Url = parts[1]
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    )
    return JSON.parse(jsonPayload)
  } catch {
    return null
  }
}


// Superadmin menu
export const SUPERADMIN_MENU: MenuRoute[] = [
  { Sno: 1, Usertype: 'Superadmin', Route: '/AdminDashboard', components: 'AdminDashboard.tsx' },
  { Sno: 1, Usertype: 'Superadmin', Route: '/ManagementDashboard', components: 'ManagementDashboard.tsx' },
  { Sno: 2, Usertype: 'Superadmin', Route: '/ServiceRequest', components: 'ServiceRequest.tsx' },
  { Sno: 3, Usertype: 'Superadmin', Route: '/FacilitatorManage', components: 'Facilitatororgmap.tsx' },
  { Sno: 4, Usertype: 'Superadmin', Route: '/UserMaster', components: 'Usermaster.tsx' },
  { Sno: 5, Usertype: 'Superadmin', Route: '/OrgMaster', components: 'OrgMaster.tsx' },
  { Sno: 5, Usertype: 'Superadmin', Route: '/MasterManage', components: 'MasterManage.tsx' },
  { Sno: 5, Usertype: 'Superadmin', Route: '/Recyclebin', components: 'Recyclebin.tsx' },
  { Sno: 6, Usertype: 'Superadmin', Route: '/Client', components: 'Client.tsx' },
  { Sno: 7, Usertype: 'Superadmin', Route: '/Contributor', components: 'Contributor.tsx' },
  { Sno: 8, Usertype: 'Superadmin', Route: '/Termsandconditions', components: 'TermsandConditions.tsx' },
  { Sno: 9, Usertype: 'Superadmin', Route: '/Privacypolicy', components: 'Privacypolicy.tsx' },
  { Sno: 10, Usertype: 'Superadmin', Route: '/OtherServices', components: 'OtherServices.tsx' },
]

export const MANAGEMENT_MENU: MenuRoute[] = [
  { Sno: 1, Usertype: 'Management', Route: '/AdminDashboard', components: 'AdminDashboard.tsx' },
  { Sno: 2, Usertype: 'Management', Route: '/ManagementDashboard', components: 'ManagementDashboard.tsx' },
  { Sno: 3, Usertype: 'Management', Route: '/AllTransactions', components: 'AllTransactions.tsx' },
  { Sno: 4, Usertype: 'Management', Route: '/ClientProfile', components: 'ClientProfile.tsx' },
]

// Admin menu
export const ADMIN_MENU: MenuRoute[] = [
  { Sno: 1, Usertype: 'Admin', Route: '/dashboard', components: 'Dashboard.tsx' },
  { Sno: 2, Usertype: 'Admin', Route: '/ServiceRequest', components: 'ServiceRequest.tsx' },
  { Sno: 2, Usertype: 'Admin', Route: '/ServiceRequestReview', components: 'ServiceRequestReview.tsx' },
  { Sno: 3, Usertype: 'Admin', Route: '/AddEmployee', components: 'AddEmployee.tsx' },
  { Sno: 4, Usertype: 'Admin', Route: '/Client', components: 'Client.tsx' },
  { Sno: 5, Usertype: 'Admin', Route: '/Contributor', components: 'Contributor.tsx' },
  { Sno: 6, Usertype: 'Admin', Route: '/Termsandconditions', components: 'TermsandConditions.tsx' },
  { Sno: 7, Usertype: 'Admin', Route: '/Privacypolicy', components: 'Privacypolicy.tsx' },
  { Sno: 8, Usertype: 'Admin', Route: '/OtherServices', components: 'OtherServices.tsx' },
]

// Fascilator menu
export const FASCILATOR_MENU: MenuRoute[] = [
  { Sno: 1, Usertype: 'Fascilator', Route: '/dashboard', components: 'Dashboard.tsx' },
  { Sno: 2, Usertype: 'Fascilator', Route: '/ServiceRequest', components: 'ServiceRequest.tsx' }, { Sno: 5, Usertype: 'Fascilator', Route: '/Contributor', components: 'Contributor.tsx' },
  { Sno: 6, Usertype: 'Fascilator', Route: '/Termsandconditions', components: 'TermsandConditions.tsx' },
  { Sno: 7, Usertype: 'Fascilator', Route: '/Privacypolicy', components: 'Privacypolicy.tsx' },
  { Sno: 8, Usertype: 'Fascilator', Route: '/OtherServices', components: 'OtherServices.tsx' },
]

// Contributor menu
export const CONTRIBUTOR_MENU: MenuRoute[] = [
  { Sno: 1, Usertype: 'Contributor', Route: '/dashboard', components: 'Dashboard.tsx' },
  { Sno: 2, Usertype: 'Contributor', Route: '/ServiceRequest', components: 'ServiceRequest.tsx' },
  { Sno: 3, Usertype: 'Contributor', Route: '/AddEmployee', components: 'AddEmployee.tsx' },
  { Sno: 6, Usertype: 'Contributor', Route: '/Termsandconditions', components: 'TermsandConditions.tsx' },
  { Sno: 7, Usertype: 'Contributor', Route: '/Privacypolicy', components: 'Privacypolicy.tsx' },
  { Sno: 8, Usertype: 'Contributor', Route: '/OtherServices', components: 'OtherServices.tsx' },
]

export const CONTRIBUTORADMIN_MENU: MenuRoute[] = [
  { Sno: 1, Usertype: 'ContributorAdmin', Route: '/ContributorDashboard', components: 'ContributorDashboard.tsx' },
  { Sno: 2, Usertype: 'ContributorAdmin', Route: '/ServiceRequest', components: 'ContributorServicerequest.tsx' },
  { Sno: 3, Usertype: 'ContributorAdmin', Route: '/ConAdminAddEmployee', components: 'ConAdminAddEmployee.tsx' },
  { Sno: 3, Usertype: 'ContributorAdmin', Route: '/ConAdminUserMaster', components: 'ConAdminUsermaster.tsx' },
  { Sno: 6, Usertype: 'ContributorAdmin', Route: '/Termsandconditions', components: 'TermsandConditions.tsx' },
  { Sno: 7, Usertype: 'ContributorAdmin', Route: '/Privacypolicy', components: 'Privacypolicy.tsx' },
  { Sno: 8, Usertype: 'ContributorAdmin', Route: '/OtherServices', components: 'OtherServices.tsx' },
]

export const CONTRIBUTORUSER_MENU: MenuRoute[] = [
  { Sno: 1, Usertype: 'ContributorUser', Route: '/ContributorDashboard', components: 'ContributorDashboard.tsx' },
  { Sno: 2, Usertype: 'ContributorUser', Route: '/ServiceRequest', components: 'ServiceRequest.tsx' },
  { Sno: 3, Usertype: 'ContributorUser', Route: '/ConUserAddEmployee', components: 'ConUserAddEmployee.tsx' },
  { Sno: 6, Usertype: 'ContributorUser', Route: '/Termsandconditions', components: 'TermsandConditions.tsx' },
  { Sno: 7, Usertype: 'ContributorUser', Route: '/Privacypolicy', components: 'Privacypolicy.tsx' },
  { Sno: 8, Usertype: 'ContributorUser', Route: '/OtherServices', components: 'OtherServices.tsx' },
]

// Client menu
export const CLIENT_MENU: MenuRoute[] = [
  { Sno: 1, Usertype: 'Client', Route: '/dashboard', components: 'Dashboard.tsx' },
  { Sno: 1, Usertype: 'Client', Route: '/CandidateVerification', components: 'CandidateVerificationForm.tsx' },
  { Sno: 2, Usertype: 'Client', Route: '/ClientRequest', components: 'ClientRequest.tsx' },
  { Sno: 3, Usertype: 'Client', Route: '/PaymentInvoice', components: 'PaymentInvoice.tsx' },
  { Sno: 4, Usertype: 'Client', Route: '/Termsandconditions', components: 'TermsandConditions.tsx' },
  { Sno: 5, Usertype: 'Client', Route: '/Privacypolicy', components: 'Privacypolicy.tsx' },
  { Sno: 6, Usertype: 'Client', Route: '/OtherServices', components: 'OtherServices.tsx' },
]

export const INTERNAL_CLIENT_MENU: MenuRoute[] = [
  { Sno: 1, Usertype: 'InternalClient', Route: '/dashboard', components: 'Dashboard.tsx' },
  { Sno: 1, Usertype: 'InternalClient', Route: '/InternalCandidateVerification', components: 'InternalCandidateVerification.tsx' },
  { Sno: 2, Usertype: 'InternalClient', Route: '/ClientRequest', components: 'ClientRequest.tsx' },
  { Sno: 3, Usertype: 'InternalClient', Route: '/PaymentInvoice', components: 'PaymentInvoice.tsx' },
  { Sno: 4, Usertype: 'InternalClient', Route: '/Termsandconditions', components: 'TermsandConditions.tsx' },
  { Sno: 5, Usertype: 'InternalClient', Route: '/Privacypolicy', components: 'Privacypolicy.tsx' },
  { Sno: 6, Usertype: 'InternalClient', Route: '/OtherServices', components: 'OtherServices.tsx' },
]

// ==========================================
// ROLE-BASED ACCESS CONTROL (RBAC) ROUTE PERMISSIONS
// ==========================================
export const ROLE_ROUTE_PERMISSIONS: Record<string, string[]> = {
  '/ManagementDashboard': ['Management'],
  '/AllTransactions': ['Management', 'Superadmin'],
  '/ClientProfile': ['Management', 'Superadmin'],
  '/dashboard': ['Superadmin', 'Admin', 'Fascilator', 'Client', 'InternalClient', 'InternetClient', 'Contributor', 'ContributorAdmin', 'ContributorUser', 'Management'],
  '/AdminDashboard': ['Superadmin', 'Management'],
  '/ContributorDashboard': ['ContributorAdmin', 'ContributorUser', 'Contributor', 'Superadmin'],
  '/CandidateVerification': ['Client', 'Superadmin'],
  '/InternalCandidateVerification': ['InternalClient', 'InternetClient', 'Superadmin'],
  '/ClientRequest': ['Superadmin', 'Admin', 'Fascilator', 'Client', 'InternalClient', 'InternetClient'],
  '/ServiceRequest': ['Superadmin', 'Admin', 'Fascilator', 'Contributor', 'ContributorAdmin', 'ContributorUser'],
  '/ServiceRequestReview': ['Admin', 'Superadmin', 'Fascilator', 'Contributor', 'ContributorAdmin', 'ContributorUser'],
  '/AddEmployee': ['Admin', 'Contributor', 'Superadmin'],
  '/ConAdminAddEmployee': ['ContributorAdmin', 'Superadmin'],
  '/ConUserAddEmployee': ['ContributorUser', 'ContributorAdmin', 'Superadmin'],
  '/ConAdminUserMaster': ['ContributorAdmin', 'Superadmin'],
  '/FacilitatorManage': ['Superadmin'],
  '/UserMaster': ['Superadmin'],
  '/OrgMaster': ['Superadmin'],
  '/Recyclebin': ['Superadmin'],
  '/Client': ['Superadmin', 'Admin', 'Fascilator'],
  '/Contributor': ['Superadmin', 'Admin', 'Fascilator'],
  '/Invoice': ['Client', 'InternalClient', 'InternetClient', 'Superadmin', 'Admin'],
  '/PaymentInvoice': ['Client', 'InternalClient', 'InternetClient'],
  '/Termsandconditions': ['Superadmin', 'Admin', 'Fascilator', 'Contributor', 'ContributorAdmin', 'ContributorUser', 'Client', 'InternalClient', 'InternetClient'],
  '/Privacypolicy': ['Superadmin', 'Admin', 'Fascilator', 'Contributor', 'ContributorAdmin', 'ContributorUser', 'Client', 'InternalClient', 'InternetClient'],
  '/OtherServices': ['Superadmin', 'Admin', 'Fascilator', 'Contributor', 'ContributorAdmin', 'ContributorUser', 'Client', 'InternalClient', 'InternetClient'],
  '/MasterManage': ['Superadmin'],
  '/Profile': ['Superadmin', 'Management', 'Admin', 'Fascilator', 'Contributor', 'ContributorAdmin', 'ContributorUser', 'Client', 'InternalClient', 'InternetClient']
}

/**
 * Normalizes user role string for reliable comparison
 */
export const normalizeUserRole = (usertype?: string): string => {
  return (usertype || '').toLowerCase().trim().replace(/[\s_-]+/g, '')
}

export const isInternalClientRole = (usertype?: string): boolean => {
  const role = normalizeUserRole(usertype)
  return role === 'internalclient' || role === 'internetclient'
}

export const isClientOrInternalClientRole = (usertype?: string): boolean => {
  const role = normalizeUserRole(usertype)
  return role === 'client' || isInternalClientRole(role)
}

/**
 * Normalizes a route path for matching (e.g. '/CandidateVerification/' -> '/CandidateVerification')
 */
export const normalizePath = (path: string): string => {
  const clean = path.split('?')[0].split('#')[0].trim()
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1)
  }
  return clean
}

/**
 * Returns the default home dashboard route for a given user type
 */
export const getDefaultDashboardRoute = (usertype?: string): string => {
  const norm = normalizeUserRole(usertype)
  if (norm.includes('superadmin')) return '/AdminDashboard'
  if (norm === 'management') return '/ManagementDashboard'
  if (isInternalClientRole(norm)) return '/InternalCandidateVerification'
  if (norm === 'client') return '/CandidateVerification'
  if (norm.includes('contributoradmin') || norm.includes('contributoruser') || norm.includes('contributor')) {
    return '/ContributorDashboard'
  }
  if (norm.includes('customer')) return '/CandidateVerification'
  if (norm === 'admin') return '/dashboard'
  if (norm.includes('fascilator')) return '/dashboard'
  return '/dashboard'
}

/**
 * Checks whether a given path is authorized for the user's role
 */
export const isRouteAllowedForUser = (pathname: string, usertype?: string): boolean => {
  const normPath = normalizePath(pathname)
  const normRole = normalizeUserRole(usertype)

  // Public paths are always allowed
  const publicPaths = ['/', '/login', '/register', '/forgot-password', '/privacy-policy', '/cookie-policy']
  if (publicPaths.includes(normPath)) {
    return true
  }

  // Superadmin has unrestricted access to all routes
  if (normRole.includes('superadmin')) {
    return true
  }

  // Profile route is accessible to every authenticated usertype
  if (normPath.toLowerCase() === '/profile') {
    return true
  }

  // Check defined role permissions table
  const allowedRoles = ROLE_ROUTE_PERMISSIONS[normPath]
  if (allowedRoles) {
    return allowedRoles.some((role) => {
      const normAllowed = normalizeUserRole(role)
      return normRole === normAllowed
    })
  }

  // Default fallback: allow if path starts with dashboard or is in user's menu
  return normPath === '/dashboard'
}

export type LoginResult = {
  otpRequired?: boolean
  message?: string
  EmailID?: string
  user?: AuthUser
}

export type AuthContextValue = {
  user: AuthUser | null
  token: string | null
  menu: MenuRoute[]
  isAuthenticated: boolean
  isLoading: boolean
  isMenuLoading: boolean
  menuError: string
  error: string
  // 10-minute session state
  remainingSeconds: number
  isExpiringSoon: boolean
  resetInactivityTimer: () => void
  extendSession: () => Promise<void>
  login: (emailId: string, password: string) => Promise<LoginResult>
  verifyOtp: (emailId: string, otp: string, password?: string) => Promise<AuthUser>
  logout: (dueToInactivity?: boolean) => void
  updateUser?: (partial: Partial<AuthUser>) => void
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)
