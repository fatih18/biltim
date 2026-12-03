import { describe, expect, test } from 'bun:test'
import type { ServerOptions } from '../serverOptions'
import { BROKER_CLIENT_ID, KURUMSAL_PUBLIC_PATHS, loopbackOrigin, withKurumsalBroker } from './broker'
import { BROKER_SECRET_LABEL, derivedSecret } from './seal'
import { ENV } from './testSupport'

const options = (): ServerOptions => ({
  authentication: { oauth: { providers: { microsoft: { clientId: 'ms', clientSecret: 's', redirectUri: 'r' } } } },
  authorization: { publicPaths: ['GET /biltim/sso', 'GET /auth/kurumsal/start'] },
})

describe('withKurumsalBroker', () => {
  test('adds the custom provider aimed at the loopback broker and the four public paths once', () => {
    const out = withKurumsalBroker(options(), ENV)
    const custom = out.authentication?.oauth?.providers?.custom
    expect(custom?.clientId).toBe(BROKER_CLIENT_ID)
    expect(custom?.clientSecret).toBe(derivedSecret(ENV, BROKER_SECRET_LABEL))
    expect(custom?.tokenUrl).toBe('http://127.0.0.1:1001/auth/kurumsal/broker/token')
    expect(custom?.userInfoUrl).toBe('http://127.0.0.1:1001/auth/kurumsal/broker/userinfo')
    expect(custom?.authorizationUrl).toBe('http://127.0.0.1:1001/auth/kurumsal/broker/authorize')
    const paths = out.authorization?.publicPaths ?? []
    for (const path of KURUMSAL_PUBLIC_PATHS) expect(paths.filter((p: string) => p === path).length).toBe(1)
    expect(paths).toContain('GET /biltim/sso')
  })

  test('the Microsoft provider stays as it was', () => {
    expect(withKurumsalBroker(options(), ENV).authentication?.oauth?.providers?.microsoft).toEqual(options().authentication?.oauth?.providers?.microsoft)
  })

  test('without SESSION_TOKEN_SECRET, or without an OAuth block, nothing changes', () => {
    const input = options()
    expect(withKurumsalBroker(input, {})).toBe(input)
    const bare: ServerOptions = { authentication: {} }
    expect(withKurumsalBroker(bare, ENV)).toBe(bare)
  })

  test('the input is never mutated', () => {
    const input = options()
    withKurumsalBroker(input, ENV)
    expect(input).toEqual(options())
  })

  test('the loopback port follows PORT, 1002 when unset', () => {
    expect(loopbackOrigin({ PORT: '1001' })).toBe('http://127.0.0.1:1001')
    expect(loopbackOrigin({})).toBe('http://127.0.0.1:1002')
  })
})
