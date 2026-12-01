import { describe, expect, it } from 'bun:test'
import { MAIL_PACKAGES, isPackageInstalled } from './mailer'

describe('isPackageInstalled', () => {
  it('asks for the package it is given and says yes when it resolves', () => {
    const asked: string[] = []
    const installed = isPackageInstalled(MAIL_PACKAGES.azure, (name) => {
      asked.push(name)
      return '/srv/biltim/Nucleus/node_modules/@azure/communication-email/dist/commonjs/index.js'
    })
    expect(installed).toBe(true)
    expect(asked).toEqual(['@azure/communication-email'])
  })

  it('says no, without throwing, when the package is not installed', () => {
    const missing = isPackageInstalled(MAIL_PACKAGES.smtp, () => {
      throw new Error("Cannot find package 'nodemailer'")
    })
    expect(missing).toBe(false)
  })

  it('says no for a non-Error throw too', () => {
    expect(
      isPackageInstalled(MAIL_PACKAGES.azure, () => {
        throw 'not found'
      })
    ).toBe(false)
  })

  it('finds the Azure package with the real resolver, from where nucleus loads it (bun links it next to nucleus-core-ts only)', () => {
    expect(isPackageInstalled(MAIL_PACKAGES.azure)).toBe(true)
  })

  it('finds nodemailer, which SMTP needs, from where nucleus loads it (be-nucleus lists it, nucleus-core-ts only as an optional peer)', () => {
    expect(isPackageInstalled(MAIL_PACKAGES.smtp)).toBe(true)
  })

  it('says no for a package nobody installed, with the real resolver', () => {
    expect(isPackageInstalled('biltim-no-such-mail-package')).toBe(false)
  })
})
