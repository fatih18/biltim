import { Filter, Search } from 'lucide-react'

export interface SearchFilters {
  entity_name: string
  operation_type: string
  user_id: string
  entity_id: string
}

interface SearchAndFiltersProps {
  searchTerm: string
  onSearchChange: (value: string) => void
  showFilters: boolean
  onToggleFilters: () => void
  filters: SearchFilters
  onFilterChange: (key: keyof SearchFilters, value: string) => void
}

export function SearchAndFilters({
  searchTerm,
  onSearchChange,
  showFilters,
  onToggleFilters,
  filters,
  onFilterChange,
}: SearchAndFiltersProps) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl shadow-lg p-4 sm:p-6 border border-slate-200 dark:border-slate-800">
      <div className="space-y-4">
        {/* Search Bar */}
        <div className="flex flex-col gap-3 xs:flex-row xs:gap-4">
          <div className="flex-1 relative">
            <Search
              className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 dark:text-slate-500"
              size={20}
            />
            <input
              type="text"
              aria-label="Kayıtlarda ara"
              placeholder="Varlık, özet veya IP ara"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <button
            type="button"
            onClick={onToggleFilters}
            className={`flex min-h-11 items-center justify-center gap-2 px-4 py-2 rounded-lg border transition-colors ${ showFilters ?'bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800'
                : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Filter size={16} />
            Filtreler
          </button>
        </div>

        {/* Filters Panel */}
        {showFilters && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-4 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
            <div>
              <label
                htmlFor="entity-name-filter"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Varlık Adı
              </label>
              <input
                id="entity-name-filter"
                type="text"
                placeholder="Varlığa göre filtrele"
                value={filters.entity_name}
                onChange={(e) => onFilterChange('entity_name', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label
                htmlFor="operation-type-filter"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                İşlem Türü
              </label>
              <select
                id="operation-type-filter"
                value={filters.operation_type}
                onChange={(e) => onFilterChange('operation_type', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Tüm İşlemler</option>
                <option value="INSERT">Oluştur</option>
                <option value="UPDATE">Güncelle</option>
                <option value="DELETE">Sil</option>
                <option value="SOFT_DELETE">Yumuşak Sil</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="user-id-filter"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Kullanıcı ID
              </label>
              <input
                id="user-id-filter"
                type="text"
                placeholder="Kullanıcıya göre filtrele"
                value={filters.user_id}
                onChange={(e) => onFilterChange('user_id', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label
                htmlFor="entity-id-filter"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Varlık ID
              </label>
              <input
                id="entity-id-filter"
                type="text"
                placeholder="Varlık ID'ye göre filtrele"
                value={filters.entity_id}
                onChange={(e) => onFilterChange('entity_id', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
