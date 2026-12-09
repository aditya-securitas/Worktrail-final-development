import type { MenuRoute } from '../auth-context'

export function flattenMenu(items: MenuRoute[]): MenuRoute[] {
  return items.flatMap((item) => [item, ...flattenMenu(item.children || item.submenu || [])])
}

export function menuPath(route: string) {
  return route.startsWith('/') ? route : `/${route}`
}

export function labelForRoute(item: MenuRoute) {
  const comp = item.components.toLowerCase()
  if (comp.includes('alltransactions')) {
    return 'All Transactions'
  }
  if (comp.includes('clientprofile')) {
    return 'Client Profile'
  }
  if (comp.includes('paymentinvoice') || comp.includes('acknowledgementslip')) {
    return 'Acknowledgement Slip'
  }
  return item.components.replace(/\.tsx?$/, '').replace(/([a-z])([A-Z])/g, '$1 $2')
}
