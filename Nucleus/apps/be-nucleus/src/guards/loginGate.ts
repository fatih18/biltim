import { bodyKind } from 'nucleus-core-ts/server'
import { demoSignInEnabled } from '../auth/demoSignIn'
import type { Env } from '../serverOptions'

/**
 * Requests answered before nucleus's rate limiter sees them.
 *
 * A login-class request that names no account is counted against ONE account's
 * budget (5) on the address key, and behind the Next server every user has the
 * same address: one `POST /auth/login {}` blocked everybody's login. The demo
 * sign-in is in the same class even while it is switched off, and so are the
 * session-approval routes of a sign-in approval Biltim does not use. A request that
 * names an account is left alone, so wrong passwords are still counted.
 */

/** The same path test nucleus uses to put a request in the login class. */
const hits = (pathname: string, route: string): boolean =>
  pathname === route || pathname.endsWith(route) || pathname.includes(`${route}/`)

const answer = (message: string, status: number): Response =>
  Response.json({ success: false, isSuccess: false, message, errors: [{ message }] }, { status })

const isEmail = (value: FormDataEntryValue | null): boolean => typeof value === 'string' && value.trim() !== ''

/** Reads a clone the way nucleus reads the attempted e-mail, so both agree on who is named. */
async function namesAccount(request: Request): Promise<boolean> {
  const kind = bodyKind(request.headers.get('content-type'))
  if (kind === 'formdata') {
    try {
      return isEmail((await request.clone().formData()).get('email'))
    } catch {
      return false
    }
  }
  let text: string
  try {
    text = await request.clone().text()
  } catch {
    // Bytes that cannot be read are nucleus's to answer, untouched.
    return true
  }
  if (kind === 'urlencoded') return isEmail(new URLSearchParams(text).get('email'))
  if (kind === 'text' || kind === 'binary') return false
  try {
    const email = Object(JSON.parse(text)).email
    return typeof email === 'string' && email.trim() !== ''
  } catch {
    return false
  }
}

export async function refuseUncountedLogin(request: Request, env: Env = process.env): Promise<Response | undefined> {
  const { pathname } = new URL(request.url)
  if (hits(pathname, '/auth/login')) {
    if (request.method !== 'POST') return answer('Giriş yalnız POST ile yapılır.', 405)
    return (await namesAccount(request)) ? undefined : answer('E-posta ve şifre gerekli.', 422)
  }
  if (hits(pathname, '/auth/demo-sign-in') && !demoSignInEnabled(env)) return answer('Bulunamadı.', 404)
  if (hits(pathname, '/sessions/approve') || hits(pathname, '/sessions/reject')) return answer('Bulunamadı.', 404)
  return undefined
}
