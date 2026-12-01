'use client'

import Image from 'next/image'
import type React from 'react'
import { useState } from 'react'
import { initialsOf } from '../../_utils/profile'
import type { UserAvatarProps } from './types'

/** The profile picture, or the initials when there is none or it fails to load. */
export function UserAvatar({ src, alt, size, className = '' }: UserAvatarProps): React.JSX.Element {
  const [imageError, setImageError] = useState(false)

  if (imageError || !src) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-sky-500 to-indigo-600 font-semibold text-white dark:from-sky-600 dark:to-indigo-700 ${className}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        {initialsOf(alt)}
      </div>
    )
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={size}
      height={size}
      className={className}
      onError={() => setImageError(true)}
      unoptimized
    />
  )
}
