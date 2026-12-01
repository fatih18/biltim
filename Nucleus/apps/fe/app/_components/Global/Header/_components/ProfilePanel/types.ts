import type React from 'react'

export type ProfilePanelProps = {
  ref: React.Ref<HTMLDivElement>
  isOpen: boolean
  name: string
  pictureSrc?: string
  onChangePassword: () => undefined
  onLogout: () => undefined
}
