import { describe, expect, it } from 'bun:test'
import { join } from 'node:path'
import {
  AZURE_OPTIONAL,
  AZURE_REQUIRED,
  DEFAULT_FROM_NAME,
  azureNotice,
  azureState,
  loadServerOptions,
  readServerOptions,
  withMailDefaults,
} from './serverOptions'
import { activeProviderLikeNucleus, resolveLikeNucleus } from './serverOptions.nucleus'

const CONFIG = join(import.meta.dir, '..', 'config.json')

const EMPTY: Record<string, string> = Object.fromEntries([...AZURE_REQUIRED, ...AZURE_OPTIONAL].map((name) => [name, '']))
const CONNECTION = 'endpoint=https://biltim.communication.azure.com/;accesskey=c2VjcmV0'
const COMPLETE = {
  ...EMPTY,
  AZURE_EMAIL_CONNECTION_STRING: CONNECTION,
  AZURE_EMAIL_SENDER_ADDRESS: 'DoNotReply@biltim.example',
}

const azureOf = (options: ReturnType<typeof loadServerOptions>) => options.email?.azure

describe('config.json email block', () => {
  const raw = readServerOptions(CONFIG)

  it('names the environment variables the Azure credentials fall back to, as the token secrets do', () => {
    expect(raw.email?.azure).toMatchObject({
      connection_string: 'AZURE_EMAIL_CONNECTION_STRING',
      sender_address: 'AZURE_EMAIL_SENDER_ADDRESS',
      from_name: 'AZURE_EMAIL_FROM_NAME',
      enabled: false,
    })
  })

  it('names no provider: the Entegrasyonlar screen does', () => {
    expect(raw.email?.provider).toBeUndefined()
    expect(Object.keys(raw.email ?? {})).toEqual(['azure'])
  })

  it('keeps the encrypted store on, which the screen writes to', () => {
    expect(Reflect.get(raw, 'secrets')).toMatchObject({ enabled: true })
  })

  it('resolves every Azure credential to nothing while the environment is empty', () => {
    const azure = azureOf(loadServerOptions(CONFIG, EMPTY))
    for (const name of [azure?.connection_string, azure?.sender_address]) {
      expect(resolveLikeNucleus(EMPTY, name)).toBeUndefined()
    }
  })

  it('resolves to what the environment holds once it is filled in', () => {
    const azure = azureOf(loadServerOptions(CONFIG, COMPLETE))
    expect(resolveLikeNucleus(COMPLETE, azure?.connection_string)).toBe(CONNECTION)
    expect(resolveLikeNucleus(COMPLETE, azure?.sender_address)).toBe('DoNotReply@biltim.example')
  })
})

describe('the Azure default switch', () => {
  it('is off with every AZURE_EMAIL_* empty, and the boot says nothing', () => {
    for (const env of [EMPTY, {}]) {
      expect(azureOf(loadServerOptions(CONFIG, env))?.enabled).toBe(false)
      expect(azureNotice(env)).toBeNull()
    }
  })

  it('is on with the connection string and the sender address', () => {
    expect(azureOf(loadServerOptions(CONFIG, COMPLETE))?.enabled).toBe(true)
    expect(azureState(COMPLETE)).toEqual({ ready: true, touched: true, missing: [] })
    expect(azureNotice(COMPLETE)).toBeNull()
  })

  it('is off when one of the two is missing, and the boot names it in one line', () => {
    for (const name of AZURE_REQUIRED) {
      const env = { ...COMPLETE, [name]: '' }
      expect(azureOf(loadServerOptions(CONFIG, env))?.enabled).toBe(false)
      expect(azureNotice(env)).toContain(name)
    }
  })

  it('counts a value of spaces as empty', () => {
    const env = { ...COMPLETE, AZURE_EMAIL_SENDER_ADDRESS: '   ' }
    expect(azureState(env).ready).toBe(false)
    expect(azureOf(loadServerOptions(CONFIG, env))?.enabled).toBe(false)
  })

  it('does not count APP_BASE_URL as an Azure value', () => {
    expect(azureState({ ...EMPTY, APP_BASE_URL: 'http://172.26.16.27:3000' }).touched).toBe(false)
  })
})

describe('the sender name', () => {
  it('is "Biltim 5S" for Azure and SMTP while AZURE_EMAIL_FROM_NAME is empty', () => {
    for (const env of [EMPTY, COMPLETE]) {
      const options = loadServerOptions(CONFIG, env)
      expect(options.email?.azure?.from_name).toBe(DEFAULT_FROM_NAME)
      expect(options.email?.smtp?.from_name).toBe(DEFAULT_FROM_NAME)
    }
  })

  it('stays the variable name for Azure when AZURE_EMAIL_FROM_NAME is filled in', () => {
    const env = { ...COMPLETE, AZURE_EMAIL_FROM_NAME: 'Çolakoğlu Kalite' }
    const azure = azureOf(loadServerOptions(CONFIG, env))
    expect(azure?.from_name).toBe('AZURE_EMAIL_FROM_NAME')
    expect(resolveLikeNucleus(env, azure?.from_name)).toBe('Çolakoğlu Kalite')
  })
})

describe('what nucleus 0.10.322 does with the options (activeEmailProvider)', () => {
  it('would serve Azure for a file that names it, even with the switch off: why the name is removed', () => {
    const named = { email: { provider: 'azure' as const, azure: { enabled: false } } }
    expect(activeProviderLikeNucleus(named)).toBe('azure')
    expect(activeProviderLikeNucleus(named, { enabled: { azure: false } })).toBe('azure')
  })

  it('serves nothing while nothing is set anywhere: no client is built, nothing is logged', () => {
    for (const env of [EMPTY, {}, { ...EMPTY, AZURE_EMAIL_FROM_NAME: 'Kalite' }]) {
      expect(activeProviderLikeNucleus(loadServerOptions(CONFIG, env))).toBeNull()
    }
  })

  it('serves Azure from a complete environment, and the screen can switch it off', () => {
    const options = loadServerOptions(CONFIG, COMPLETE)
    expect(activeProviderLikeNucleus(options)).toBe('azure')
    expect(activeProviderLikeNucleus(options, { enabled: { azure: false } })).toBeNull()
  })

  it('serves the provider the screen chose and switched on', () => {
    const options = loadServerOptions(CONFIG, EMPTY)
    expect(activeProviderLikeNucleus(options, { provider: 'smtp', enabled: { smtp: true } })).toBe('smtp')
    expect(activeProviderLikeNucleus(options, { provider: 'azure', enabled: { azure: true } })).toBe('azure')
    expect(activeProviderLikeNucleus(options, { provider: 'smtp', enabled: { smtp: false } })).toBeNull()
  })

  it('lets the screen move sending from an environment Azure to SMTP', () => {
    const options = loadServerOptions(CONFIG, COMPLETE)
    expect(activeProviderLikeNucleus(options, { provider: 'smtp', enabled: { smtp: true } })).toBe('smtp')
  })
})

describe('withMailDefaults', () => {
  it('does not change the options it was given, so a second read starts from the file again', () => {
    const options = { appId: 'biltim', email: { provider: 'azure' as const, azure: { enabled: false } } }
    const on = withMailDefaults(options, COMPLETE)
    expect(on.email?.azure?.enabled).toBe(true)
    expect(on.email?.provider).toBeUndefined()
    expect(withMailDefaults(on, EMPTY).email?.azure?.enabled).toBe(false)
    expect(options).toEqual({ appId: 'biltim', email: { provider: 'azure', azure: { enabled: false } } })
  })

  it('turns an "enabled: true" in the file off while the environment is empty', () => {
    const options = { email: { azure: { enabled: true, connection_string: 'AZURE_EMAIL_CONNECTION_STRING' } } }
    expect(withMailDefaults(options, EMPTY).email?.azure?.enabled).toBe(false)
  })

  it('adds no Azure block to options without one, and keeps an SMTP name the file sets', () => {
    const options = withMailDefaults({ appId: 'biltim', email: { smtp: { from_name: 'Kalite' } } }, EMPTY)
    expect(options.email?.azure).toBeUndefined()
    expect(options.email?.smtp?.from_name).toBe('Kalite')
  })

  it('keeps every other setting of the file', () => {
    const options = loadServerOptions(CONFIG, COMPLETE)
    expect(options.appId).toBe('biltim')
    expect(options.authentication?.accessToken?.secret).toBe('ACCESS_TOKEN_SECRET')
    expect(options.authorization?.godminEmail).toBe('GODMIN_EMAIL')
    expect(options.email?.azure?.connection_string).toBe('AZURE_EMAIL_CONNECTION_STRING')
  })
})
