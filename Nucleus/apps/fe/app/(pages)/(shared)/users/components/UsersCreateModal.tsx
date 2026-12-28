'use client'

import { roleDescription, roleLabel } from '@/app/_utils/roleLabel'
import type { RoleJSON } from '@monorepo/db-entities/schemas/default/role'
import React, { useEffect, useMemo, useState } from 'react'
import { useGenericApiActions } from '@/app/_hooks/UseNucleusApi'
import {
  PasswordRuleList,
  passwordProblems,
  readServerReasons,
  SELF_SERVICE_PASSWORD_POLICY,
} from '@/app/_components/Global/PasswordRules'
import { toast } from "sonner";

interface UsersCreateModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (payload: {
    email: string
    password: string
    firstName: string
    lastName: string
    roleIds: string[]
  }) => void
  isSubmitting: boolean
  /*
   * Çağıranın verebileceği roller. Sunucu Super Admin'i yalnız bir Super
   * Admin'den, godmin rolünü yalnız godmin'den kabul ediyor; listede durup
   * seçilen bir rol "Bu rolü verme yetkiniz yok" ile dönüyordu. Verilmezse
   * hepsi listelenir.
   */
  canAssignRole?: (role: RoleJSON) => boolean
  /**
   * Sunucunun verdiği, bu kişinin atayabileceği roller (GET /biltim/users/ranks).
   * Verilirse GET /roles okunmaz — Merkez Ekip o uca erişemiyor.
   */
  assignableRoles?: Array<{ id: string; name: string; alias: string | null; description: string | null; is_system: boolean }>
}

const normalize = (v: string) =>
  (v || '')
    .toLocaleLowerCase('tr-TR')
    .trim()

const isString = (v: unknown): v is string => typeof v === 'string'

// ✅ Birlikte seçilebilecek ikili kombinasyonlar:
// 1) Denetçi + Saha Sorumlusu
// 2) Denetçi + Merkez Ekip
// EN/TR alias destekli
const FIELD_MANAGER_ALIASES = new Set([
  normalize('Field Manager'),
  normalize('Saha Sorumlusu'),
  normalize('Saha Sorumlusu '),
])

const AUDITOR_ALIASES = new Set([
  normalize('Auditor'),
  normalize('Denetçi'),
  normalize('Denetci'),
])

const MERKEZ_EKIP_ALIASES = new Set([
  normalize('Merkez Ekip'),
  normalize('Content Manager Core Team'),
  normalize('merkez ekip'),
])

function isFieldManagerAlias(alias: string) {
  return FIELD_MANAGER_ALIASES.has(normalize(alias))
}
function isAuditorAlias(alias: string) {
  return AUDITOR_ALIASES.has(normalize(alias))
}
function isMerkezEkipAlias(alias: string) {
  return MERKEZ_EKIP_ALIASES.has(normalize(alias))
}

export function UsersCreateModal({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting,
  canAssignRole,
  assignableRoles: serverRoles,
}: UsersCreateModalProps) {
  const actions = useGenericApiActions()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [availableRoles, setAvailableRoles] = useState<RoleJSON[]>([])
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([])
  const [isLoadingRoles, setIsLoadingRoles] = useState(false)
  // Liste boş geldiyle hiç gelmedi aynı şey değil: ikincisinde "Rol
  // bulunamadı" demek yanlış yönlendiriyordu (canlıda oturum süresi dolunca
  // GET /roles 401 döndü ve form "Rol bulunamadı" gösterdi).
  const [rolesError, setRolesError] = useState<string | null>(null)

  const assignableRoles = useMemo(
    () => (canAssignRole ? availableRoles.filter(canAssignRole) : availableRoles),
    [availableRoles, canAssignRole]
  )

  const rolesById = useMemo(() => {
    return new Map(availableRoles.map((r) => [r.id, r]))
  }, [availableRoles])

  const selectedAliases = useMemo(() => {
    return selectedRoleIds.map((id) => rolesById.get(id)?.alias).filter(isString)
  }, [selectedRoleIds, rolesById])

  function isValidSelection(nextIds: string[]): boolean {
    // 0 veya 1 rol: her zaman serbest
    if (nextIds.length <= 1) return true

    // 3+ rol: yasak
    if (nextIds.length > 2) return false

    // 2 rol: izin verilen çiftler
    //  - FM + Auditor
    //  - Merkez Ekip + Auditor
    const nextAliases = nextIds.map((id) => rolesById.get(id)?.alias).filter(isString)
    const hasFM = nextAliases.some(isFieldManagerAlias)
    const hasAuditor = nextAliases.some(isAuditorAlias)
    const hasMerkezEkip = nextAliases.some(isMerkezEkipAlias)

    return (hasFM && hasAuditor) || (hasMerkezEkip && hasAuditor)
  }

  function canToggleOn(targetRoleId: string): boolean {
    // zaten seçiliyse (off için) her zaman izin
    if (selectedRoleIds.includes(targetRoleId)) return true

    // hiç seçim yoksa her rol seçilebilir
    if (selectedRoleIds.length === 0) return true

    // zaten 2 seçim varsa daha fazla seçilemez
    if (selectedRoleIds.length >= 2) return false

    // 1 seçim varsa ikinci seçimin kuralı:
    // FM <-> Auditor veya MerkezEkip <-> Auditor
    const selectedAlias = selectedAliases[0] || ''
    const targetAlias = rolesById.get(targetRoleId)?.alias || ''

    if (isFieldManagerAlias(selectedAlias)) return isAuditorAlias(targetAlias)
    if (isMerkezEkipAlias(selectedAlias)) return isAuditorAlias(targetAlias)
    if (isAuditorAlias(selectedAlias)) return isFieldManagerAlias(targetAlias) || isMerkezEkipAlias(targetAlias)

    // seçili rol bu çiftlerden değilse ikinci hiçbir rol seçilemez
    return false
  }

  function toggleRole(roleId: string, nextChecked: boolean) {
    setSelectedRoleIds((prev) => {
      if (!nextChecked) return prev.filter((id) => id !== roleId)

      const next = prev.includes(roleId) ? prev : [...prev, roleId]
      if (isValidSelection(next)) return next

      toast.error('Aynı anda yalnızca "Denetçi + Saha Sorumlusu" (Auditor + Field Manager) birlikte seçilebilir. Diğer roller yalnızca tek seçilebilir.')
      return prev
    })
  }

  useEffect(() => {
    if (!isOpen) return

    setEmail('')
    setPassword('')
    setFirstName('')
    setLastName('')
    setSelectedRoleIds([])
    setAvailableRoles([])
    setRolesError(null)

    if (serverRoles && serverRoles.length > 0) {
      setAvailableRoles(serverRoles as unknown as RoleJSON[])
      return
    }

    setIsLoadingRoles(true)
    actions.GET_ROLES?.start({
      payload: { page: 1, limit: 100 },
      onAfterHandle: (data) => {
        setIsLoadingRoles(false)
        if (!data) return
        setAvailableRoles(data.data)
      },
      onErrorHandle: (error) => {
        setIsLoadingRoles(false)
        console.error('Get roles failed:', error)
        const reasons = readServerReasons(error)
        setRolesError(
          reasons.length > 0
            ? `Roller yüklenemedi: ${reasons.join(' ')}`
            : 'Roller yüklenemedi. Sayfayı yenileyip tekrar deneyin.'
        )
      },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, serverRoles])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (selectedRoleIds.length === 0) {
      toast.error('Lütfen en az bir rol seçin.')
      return
    }
    // Profil tablosunda ad ve soyad zorunlu ve en çok 100 karakter; sunucu
    // profili yazamazsa kullanıcıyı yine açıp adı boş bırakıyor.
    if (!firstName.trim() || !lastName.trim()) {
      toast.error('Ad ve soyad boş olamaz.')
      return
    }
    // Sunucu kurulumun şifre kuralını uyguluyor; aynı kural burada da
    // bakılıyor ki form, sunucunun reddedeceği şifreyi göndermesin.
    const problems = passwordProblems(SELF_SERVICE_PASSWORD_POLICY, password)
    if (problems.length > 0) {
      toast.error(problems.join(' '))
      return
    }
    await onSubmit({
      email,
      password,
      firstName,
      lastName,
      roleIds: selectedRoleIds,
    })
  }

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm overflow-y-auto overscroll-contain px-4 py-6 flex items-start justify-center"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 shadow-2xl shadow-slate-950/70 my-0"
      >
        <form
          onSubmit={handleSubmit}
          className="space-y-6 px-6 py-6 max-h-[calc(100vh-3rem)] overflow-y-auto"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 md:text-xl">
                Kullanıcı Oluştur
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Hesap bilgilerini girin ve kullanıcıya rol atayın.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/40 px-2 py-1 text-slate-700 dark:text-slate-300 hover:bg-white hover:dark:bg-slate-950/70 hover:text-slate-900 hover:dark:text-slate-100 transition-colors"
              aria-label="Close create user modal"
            >
              ×
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="create-user-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                E-posta
              </label>
              <input
                id="create-user-email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 !bg-white dark:bg-slate-950/70 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none ring-sky-500/40 placeholder:text-slate-500 placeholder:dark:text-slate-400 focus:border-sky-400 focus:ring-2"
              />
            </div>

            <div>
              <label
                htmlFor="create-user-password"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Geçici Şifre
              </label>
              <input
                id="create-user-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 !bg-white dark:bg-slate-950/70 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none ring-sky-500/40 placeholder:text-slate-500 placeholder:dark:text-slate-400 focus:border-sky-400 focus:ring-2"
              />
              <div className="mt-2">
                <PasswordRuleList policy={SELF_SERVICE_PASSWORD_POLICY} password={password} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="create-user-first-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Ad
                </label>
                <input
                  id="create-user-first-name"
                  type="text"
                  required
                  maxLength={100}
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none ring-sky-500/40 placeholder:text-slate-500 placeholder:dark:text-slate-400 focus:border-sky-400 focus:ring-2"
                />
              </div>

              <div>
                <label
                  htmlFor="create-user-last-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Soyad
                </label>
                <input
                  id="create-user-last-name"
                  type="text"
                  required
                  maxLength={100}
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none ring-sky-500/40 placeholder:text-slate-500 placeholder:dark:text-slate-400 focus:border-sky-400 focus:ring-2"
                />
              </div>
            </div>

            <div>
              <p className="block text-xs font-medium text-slate-700 dark:text-slate-300">Roller <span className="text-rose-400">*</span></p>

              <div className="mt-2 max-h-40 md:max-h-48 space-y-1 overflow-y-auto rounded-lg border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950/40 p-3">
                {isLoadingRoles ? (
                  <div className="flex items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-500 border-t-sky-400" />
                    Roller yükleniyor...
                  </div>
                ) : rolesError ? (
                  <p className="text-xs text-rose-700 dark:text-rose-300">{rolesError}</p>
                ) : assignableRoles.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">Rol bulunamadı.</p>
                ) : (
                  assignableRoles.map((role) => {
                    const isSelected = selectedRoleIds.includes(role.id)
                    const disabled = !isSelected && !canToggleOn(role.id)

                    return (
                      <label
                        key={role.id}
                        className={[
                          'flex items-center justify-between gap-2 rounded-md border border-transparent px-2 py-1.5 text-sm transition-colors',
                          disabled
                            ? 'opacity-50 cursor-not-allowed'
                            : 'hover:border-slate-300 hover:dark:border-slate-800 hover:bg-slate-50 hover:dark:bg-slate-900/60 cursor-pointer',
                        ].join(' ')}
                      >
                        <span className="flex-1 min-w-0">
                          <span
                            className="block truncate text-xs font-semibold text-slate-900 dark:text-slate-100"
                            title={roleLabel(role) || undefined}
                          >
                            {roleLabel(role)}
                          </span>
                          {/*
                            The description is what tells someone what they are
                            granting. It clipped with an ellipsis and no title,
                            so the sentence simply ended — "Full system access -
                            God mode equivalent for non-…" — with no way to read
                            the rest.
                          */}
                          {roleDescription(role, role.description) ? (
                            <span
                              className="block truncate text-[11px] text-slate-500 dark:text-slate-400"
                              title={roleDescription(role, role.description) ?? undefined}
                            >
                              {roleDescription(role, role.description)}
                            </span>
                          ) : null}
                        </span>

                        <span className="flex items-center gap-2">
                          {role.is_system ? (
                            <span className="rounded-full border border-amber-800/50 bg-amber-100 dark:bg-amber-950/25 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-200">
                              Sistem
                            </span>
                          ) : null}

                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={disabled}
                            onChange={(event) => toggleRole(role.id, event.target.checked)}
                            className="h-4 w-4 rounded border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-950/70 text-sky-700 dark:text-sky-400 focus:ring-sky-500/40"
                          />
                        </span>
                      </label>
                    )
                  })
                )}
              </div>

              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Rol seçimi zorunludur. Çoklu seçimde yalnızca Denetçi + Saha Sorumlusu veya Denetçi + Merkez Ekip birlikte seçilebilir.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-300 dark:border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/40 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-white hover:dark:bg-slate-950/70 transition-colors"
            >
              Vazgeç
            </button>

            <button
              type="submit"
              disabled={isSubmitting || selectedRoleIds.length === 0}
              className="rounded-lg bg-sky-500 px-5 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Oluşturuluyor…' : 'Kullanıcı Oluştur'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
