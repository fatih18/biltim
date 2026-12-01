import React, { useRef } from 'react'

type DateInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'onChange'
> & {
  value: string
  onChange: (value: string) => void
}

export function DateInput({ value, onChange, className = '', ...rest }: DateInputProps) {
  const ref = useRef<HTMLInputElement>(null)

  const openPicker = () => {
    const el = ref.current
    if (!el) return
    el.showPicker?.()
    el.focus()
  }

  return (
    // 44 px of hit area on touch screens (Kadraj: the wrapper was 34 px high).
    <div onClick={openPicker} className="flex min-h-11 cursor-pointer items-center">
      <input
        {...rest}
        ref={ref}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={className}
      />
    </div>
  )
}