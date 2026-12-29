import { useEffect, useState } from 'react'

interface StepperProps {
  label: string
  name: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}

export function Stepper({ label, name, value, min, max, onChange }: StepperProps) {
  // Typing goes through half-finished numbers, so the plan only changes when the text is a usable one.
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])
  const button = 'grid w-9 place-items-center text-lg text-muted hover:text-ink disabled:opacity-30'
  return (
    <div role="group" aria-label={name} className="text-[13px] text-muted">
      {label}
      <div className="mt-1 flex h-10 rounded-lg bg-surface">
        <button className={button} aria-label="Fewer" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
        <input
          inputMode="numeric"
          value={text}
          aria-label={name}
          className="w-9 bg-transparent text-center text-[15px] font-semibold text-ink tabular-nums"
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const next = e.target.value.replace(/\D/g, '')
            setText(next)
            if (Number(next) >= min && Number(next) <= max) onChange(Number(next))
          }}
          onBlur={() => setText(String(value))}
        />
        <button className={button} aria-label="More" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>+</button>
      </div>
    </div>
  )
}
