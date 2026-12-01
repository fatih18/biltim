import type { RoleJSON } from '@monorepo/db-entities/schemas/default/role'
import { roleDescription, roleLabel } from '@/app/_utils/roleLabel'
import { Edit3, Loader2, Shield, Trash2 } from 'lucide-react'

type RolesTableProps = {
  roles: RoleJSON[]
  isLoading: boolean
  onEdit: (role: RoleJSON) => void
  onDelete: (role: RoleJSON) => void
  onManageClaims: (role: RoleJSON) => void
}

export function RolesTable({
  roles,
  isLoading,
  onEdit,
  onDelete,
  onManageClaims,
}: RolesTableProps) {
  const hasData = roles.length > 0

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
        <thead className="bg-slate-50 dark:bg-slate-900">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Ad
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Açıklama
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Tür
            </th>
            <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              İşlemler
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
          {isLoading ? (
            <tr>
              <td colSpan={4} className="px-4 py-12 text-center">
                <div className="flex items-center justify-center gap-2 text-slate-600 dark:text-slate-400">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Roller yükleniyor...</span>
                </div>
              </td>
            </tr>
          ) : !hasData ? (
            <tr>
              <td colSpan={4} className="px-4 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                Rol bulunamadı.
              </td>
            </tr>
          ) : (
            roles.map((role) => (
              <tr key={role.id} className="hover:bg-slate-50/80 hover:dark:bg-slate-800/60">
                <td className="px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100">{roleLabel(role)}</td>
                <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                  {roleDescription(role, role.description) || <span className="text-slate-600 dark:text-slate-400">—</span>}
                </td>
                <td className="px-4 py-3">
                  {role.is_system ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                      <Shield className="h-3 w-3" />
                      Sistem
                    </span>
                  ) : (
                    <span className="inline-flex rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-xs text-slate-700 dark:text-slate-300">
                      Özel
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onManageClaims(role)}
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                    >
                      <span>Yetkileri Yönet</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(role)}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 hover:dark:bg-slate-800/60"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>Düzenle</span>
                    </button>
                    {!role.is_system && (
                      <button
                        type="button"
                        onClick={() => onDelete(role)}
                        className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Sil</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
