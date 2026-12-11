// Componentes básicos: grandes, oscuros y para usar con el pulgar.
import { useEffect, useState, type ReactNode } from 'react'

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'

const VARIANTS: Record<BtnVariant, string> = {
  primary: 'bg-lime-400 text-black active:bg-lime-300 font-bold',
  secondary: 'bg-neutral-800 text-neutral-100 active:bg-neutral-700',
  ghost: 'bg-transparent text-neutral-300 active:bg-neutral-800',
  danger: 'bg-red-900/70 text-red-100 active:bg-red-800',
  success: 'bg-emerald-600 text-white active:bg-emerald-500 font-bold',
}

export function Btn({
  children, onClick, variant = 'secondary', className = '', disabled, small, type = 'button',
}: {
  children: ReactNode
  onClick?: () => void
  variant?: BtnVariant
  className?: string
  disabled?: boolean
  small?: boolean
  type?: 'button' | 'submit'
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${VARIANTS[variant]} ${small ? 'min-h-[44px] px-3 text-base' : 'min-h-[52px] px-4 text-lg'} rounded-xl disabled:opacity-40 select-none ${className}`}
    >
      {children}
    </button>
  )
}

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={`rounded-2xl bg-neutral-900 border border-neutral-800 p-4 ${onClick ? 'active:bg-neutral-800 cursor-pointer' : ''} ${className}`}>
      {children}
    </div>
  )
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="mt-5">
      <div className="flex items-center justify-between mb-2 px-1">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-400">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}

export function Bar({ value, max, color = 'bg-lime-400', marker }: { value: number; max: number; color?: string; marker?: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className="relative h-3 w-full rounded-full bg-neutral-800 overflow-hidden">
      <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      {marker != null && max > 0 && (
        <div className="absolute top-0 h-full w-0.5 bg-white/60" style={{ left: `${Math.min(100, (marker / max) * 100)}%` }} />
      )}
    </div>
  )
}

export function Stepper({
  label, value, onChange, onStep, step = 1, min = 0, hint,
}: { label: string; value: number; onChange?: (v: number) => void; onStep?: (delta: number) => void; step?: number; min?: number; hint?: string }) {
  // onStep suma sobre lo guardado (no se pierden toques rápidos); onChange fija el valor
  const go = (d: number) => (onStep ? onStep(d) : onChange?.(Math.max(min, round(value + d))))
  return (
    <div className="flex items-center justify-between gap-2 py-1">
      <div className="min-w-0">
        <div className="text-base leading-tight">{label}</div>
        {hint && <div className="text-xs text-neutral-500">{hint}</div>}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button type="button" className="h-11 w-11 rounded-xl bg-neutral-800 text-2xl active:bg-neutral-700" onClick={() => go(-step)}>−</button>
        <div className="w-10 text-center text-xl font-bold tabular-nums">{fmt(value)}</div>
        <button type="button" className="h-11 w-11 rounded-xl bg-neutral-800 text-2xl active:bg-neutral-700" onClick={() => go(step)}>+</button>
      </div>
    </div>
  )
}

function round(n: number) {
  return Math.round(n * 100) / 100
}
function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}

export function Check({ checked, onChange, label, sub }: { checked: boolean; onChange: (v: boolean) => void; label: string; sub?: string }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`w-full min-h-[52px] flex items-center gap-3 rounded-xl px-3 py-2 text-left ${checked ? 'bg-emerald-900/40' : 'bg-neutral-800/60'} active:bg-neutral-700`}
    >
      <span className={`h-7 w-7 shrink-0 rounded-lg border-2 flex items-center justify-center text-lg font-bold ${checked ? 'bg-emerald-500 border-emerald-500 text-black' : 'border-neutral-500'}`}>
        {checked ? '✓' : ''}
      </span>
      <span className="min-w-0">
        <span className={`block text-base ${checked ? 'text-neutral-300' : ''}`}>{label}</span>
        {sub && <span className="block text-xs text-neutral-500">{sub}</span>}
      </span>
    </button>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70" onClick={onClose}>
      <div
        className="max-h-[88vh] overflow-y-auto rounded-t-3xl bg-neutral-900 border-t border-neutral-700 p-4 pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xl font-bold">{title}</h3>
          <button type="button" onClick={onClose} className="h-11 w-11 rounded-xl bg-neutral-800 text-xl">✕</button>
        </div>
        {children}
        <div className="h-4" />
      </div>
    </div>
  )
}

export function Header({ title, onBack, right, sub }: { title: string; onBack?: () => void; right?: ReactNode; sub?: string }) {
  return (
    <header className="sticky top-0 z-30 bg-neutral-950/95 backdrop-blur border-b border-neutral-800 pt-safe">
      <div className="flex items-center gap-2 px-2 py-2 min-h-[56px]">
        {onBack && (
          <button type="button" onClick={onBack} className="h-11 min-w-11 px-2 rounded-xl text-lime-400 text-lg active:bg-neutral-800">‹ Atrás</button>
        )}
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold truncate">{title}</h1>
          {sub && <div className="text-xs text-neutral-400 truncate">{sub}</div>}
        </div>
        {right}
      </div>
    </header>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block mb-3">
      <span className="block text-sm text-neutral-400 mb-1">{label}</span>
      {children}
      {hint && <span className="block text-xs text-neutral-500 mt-1">{hint}</span>}
    </label>
  )
}

export const inputCls = 'w-full min-h-[48px] rounded-xl bg-neutral-800 border border-neutral-700 px-3 text-lg text-white placeholder:text-neutral-500 focus:outline-none focus:border-lime-400'

export function Alert({ tone = 'info', title, children, actions, onDismiss }: {
  tone?: 'info' | 'warn' | 'good' | 'bad'
  title: string
  children?: ReactNode
  actions?: ReactNode
  onDismiss?: () => void
}) {
  const tones = {
    info: 'border-sky-700 bg-sky-950/50',
    warn: 'border-amber-600 bg-amber-950/40',
    good: 'border-emerald-600 bg-emerald-950/40',
    bad: 'border-red-700 bg-red-950/40',
  }
  const icons = { info: 'ℹ️', warn: '⚠️', good: '🔥', bad: '🛑' }
  return (
    <div className={`rounded-2xl border p-3 ${tones[tone]}`}>
      <div className="flex items-start gap-2">
        <span className="text-lg leading-6">{icons[tone]}</span>
        <div className="flex-1 min-w-0">
          <div className="font-semibold leading-6">{title}</div>
          {children && <div className="text-sm text-neutral-300 mt-1">{children}</div>}
          {actions && <div className="flex flex-wrap gap-2 mt-2">{actions}</div>}
        </div>
        {onDismiss && (
          <button type="button" onClick={onDismiss} className="h-9 w-9 -mr-1 -mt-1 rounded-lg text-neutral-400 active:bg-neutral-800" aria-label="Ocultar">✕</button>
        )}
      </div>
    </div>
  )
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-xl bg-neutral-800/60 p-3">
      <div className="text-xs text-neutral-400">{label}</div>
      <div className="text-2xl font-bold tabular-nums leading-tight">{value}</div>
      {sub && <div className="text-xs text-neutral-400">{sub}</div>}
    </div>
  )
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-xl bg-neutral-900 p-1 no-scrollbar">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`min-h-[44px] shrink-0 grow rounded-lg px-3 text-base ${value === o.value ? 'bg-neutral-700 text-white font-semibold' : 'text-neutral-400'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-neutral-700 p-6 text-center text-neutral-400">{children}</div>
}

/**
 * Campo numérico que deja escribir "42." o "42," sin borrar el punto: guarda el texto
 * y solo avisa el número cuando es válido.
 */
export function NumInput({ value, onValue, placeholder, className = '', id, integer }: {
  value: number | null
  onValue: (v: number | null) => void
  placeholder?: string
  className?: string
  id?: string
  integer?: boolean
}) {
  const [text, setText] = useState(value == null ? '' : String(value))
  useEffect(() => {
    const parsed = text.trim() === '' ? null : Number(text.replace(',', '.'))
    if (parsed !== value) setText(value == null ? '' : String(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <input
      id={id}
      inputMode={integer ? 'numeric' : 'decimal'}
      className={className}
      placeholder={placeholder}
      value={text}
      onChange={(e) => {
        const raw = e.target.value.replace(/[^0-9.,]/g, '')
        setText(raw)
        if (raw.trim() === '') return onValue(null)
        const n = Number(raw.replace(',', '.'))
        if (!isNaN(n)) onValue(n)
      }}
    />
  )
}
