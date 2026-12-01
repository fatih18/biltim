const PATHS_WITHOUT_HEADER = ['/login', '/register', '/not-found']

/** Screens drawn without the navigation bar. */
export function isHeaderlessPath(path: string): boolean {
  return (
    PATHS_WITHOUT_HEADER.includes(path) ||
    path.startsWith('/lyrics') ||
    (path.startsWith('/pocs/') && path !== '/pocs')
  )
}
