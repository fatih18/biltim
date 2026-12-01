import { describe, expect, test } from 'bun:test'
import { readServerOptions } from '../serverOptions'
import { demoSignInEnabled, withDemoSignIn } from './demoSignIn'

const options = readServerOptions('./config.json')

describe('demo sign-in switch', () => {
  test('config.json alone never turns it on', () => {
    expect(options.authentication?.demoSignIn?.enabled).toBe(false)
  })

  test('off without the secret: the live server', () => {
    expect(demoSignInEnabled({})).toBe(false)
    expect(demoSignInEnabled({ DEMO_SIGN_IN_SECRET: '   ' })).toBe(false)
    expect(withDemoSignIn(options, {}).authentication?.demoSignIn?.enabled).toBe(false)
  })

  test('on with the secret, limited to @demo.test, secret named not copied', () => {
    const demo = withDemoSignIn(options, { DEMO_SIGN_IN_SECRET: 'x'.repeat(48) }).authentication?.demoSignIn
    expect(demo).toEqual({ enabled: true, secret: 'DEMO_SIGN_IN_SECRET', emailDomain: 'demo.test' })
  })

  test('the rest of authentication is kept', () => {
    const out = withDemoSignIn(options, { DEMO_SIGN_IN_SECRET: 'x'.repeat(48) })
    expect(out.authentication?.oauth).toEqual(options.authentication?.oauth)
    expect(out.authentication?.login).toEqual(options.authentication?.login)
  })
})
