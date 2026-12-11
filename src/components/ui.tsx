// Componentes base · Liquid Glass. Grandes, para el pulgar, con respuesta al apoyar el dedo.
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, Flame, Info, OctagonAlert, TriangleAlert, X } from 'lucide-react'

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'

const VARIANTS: Record<BtnVariant, string> = {
  primary: 'liquid-lime font-semibold',
  secondary: 'bg-white/[0.08] border border-white/[0.08] shadow-[inset_0_1px_0_rgb(255_255_255/0.09)] text-neutral-100 active:bg-white/[0.14]',
  ghost: 'bg-transparent text-white/70 active:bg-white/[0.08]',
  danger: 'bg-red-500/15 border border-red-400/25 text-red-200 active:bg-red-500/25',
  success: 'liquid-green font-semibold',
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
      className={`${VARIANTS[variant]} ${small ? 'min-h-[44px] px-4 text-[15px]' : 'min-h-[54px] px-5 text-[17px]'} rounded-full inline-flex items-center justify-center gap-2 disabled:opacity-35 ${className}`}
    >
      {children}
    </button>
  )
}

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={`glass rim rounded-[26px] p-4 ${onClick ? 'pressable cursor-pointer active:bg-white/[0.06]' : ''} ${className}`}>
      {children}
    </div>
  )
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="mt-6">
      <div className="flex items-center justify-between mb-2 px-1.5">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.09em] text-white/45">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}

/** Se llena al aparecer (con curva fuerte) y cada vez que cambia el valor. */
export function Bar({ value, max, color = 'bg-lime-400', marker }: { value: number; max: number; color?: string; marker?: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(pct))
    return () => cancelAnimationFrame(id)
  }, [pct])
  return (
    <div className="relative h-3 w-full rounded-full bg-white/[0.07] shadow-[inset_0_1px_2px_rgb(0_0_0/0.35)] overflow-hidden">
      <div
        className={`bar-fill relative h-full rounded-full ${color}`}
        style={{ width: `${shown}%`, transition: 'width 700ms var(--ease-out), background-color 300ms ease' }}
      >
        <div className="absolute inset-x-1 top-[2px] h-[3px] rounded-full bg-white/45" />
      </div>
      {marker != null && max > 0 && (
        <div className="absolute top-0 h-full w-0.5 bg-white/70" style={{ left: `${Math.min(100, (marker / max) * 100)}%` }} />
      )}
    </div>
  )
}

/** Anillo de progreso (SVG). value/max en 0..1 se dibuja con trazo animado. */
export function Ring({ value, max, size = 64, stroke = 8, color = '#a3e635', track = 'rgb(255 255 255 / 0.08)', children }: {
  value: number; max: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = max > 0 ? Math.min(1, value / max) : 0
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(pct))
    return () => cancelAnimationFrame(id)
  }, [pct])
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - shown)}
          style={{ transition: 'stroke-dashoffset 900ms var(--ease-out)', filter: `drop-shadow(0 0 6px ${color}66)` }}
        />
      </svg>
      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  )
}

export function Stepper({
  label, value, onChange, onStep, step = 1, min = 0, hint,
}: { label: string; value: number; onChange?: (v: number) => void; onStep?: (delta: number) => void; step?: number; min?: number; hint?: string }) {
  // onStep suma sobre lo guardado (no se pierden toques rápidos); onChange fija el valor
  const go = (d: number) => (onStep ? onStep(d) : onChange?.(Math.max(min, round(value + d))))
  const btn = 'h-11 w-11 rounded-full bg-white/[0.08] border border-white/[0.08] shadow-[inset_0_1px_0_rgb(255_255_255/0.1)] text-2xl leading-none active:bg-white/[0.15]'
  return (
    <div className="flex items-center justify-between gap-2 py-1">
      <div className="min-w-0">
        <div className="text-base leading-tight">{label}</div>
        {hint && <div className="text-xs text-white/40">{hint}</div>}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button type="button" className={btn} onClick={() => go(-step)} aria-label={`Menos ${label}`}>−</button>
        <div className="w-10 text-center text-xl font-semibold num">
          <span key={value} className="inline-block animate-[pop_320ms_var(--ease-bouncy)]">{fmt(value)}</span>
        </div>
        <button type="button" className={btn} onClick={() => go(step)} aria-label={`Más ${label}`}>+</button>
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
      className={`w-full min-h-[54px] flex items-center gap-3 rounded-2xl px-3 py-2 text-left border ${checked ? 'bg-emerald-400/[0.10] border-emerald-300/20' : 'bg-white/[0.04] border-white/[0.06]'} active:bg-white/[0.1]`}
    >
      <span className={`set-check h-7 w-7 shrink-0 rounded-full flex items-center justify-center ${checked ? 'liquid-green' : 'border-2 border-white/25'}`} data-done={checked}>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round"><path className="draw" d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </span>
      <span className="min-w-0">
        <span className={`block text-base transition-colors ${checked ? 'text-white/60' : ''}`}>{label}</span>
        {sub && <span className="block text-xs text-white/40">{sub}</span>}
      </span>
    </button>
  )
}

/**
 * Hoja que sube desde abajo. Se cierra con ✕, tocando afuera o arrastrando hacia abajo
 * (un movimiento rápido basta, no hace falta arrastrar hasta el fondo).
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number; t: number; dy: number; id: number; captured: boolean } | null>(null)

  useEffect(() => {
    if (open) {
      setMounted(true)
      // dos frames: el panel se pinta abajo y luego sube (así hay transición)
      let b = 0
      const a = requestAnimationFrame(() => { b = requestAnimationFrame(() => setShown(true)) })
      return () => { cancelAnimationFrame(a); cancelAnimationFrame(b) }
    }
    setShown(false)
    if (panel.current) { panel.current.style.transform = ''; panel.current.style.transition = '' }
    const t = setTimeout(() => setMounted(false), 280)
    return () => clearTimeout(t)
  }, [open])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])

  if (!mounted) return null

  const onDown = (e: RPointerEvent) => {
    if (drag.current) return // un solo dedo
    if ((e.target as HTMLElement).closest('button')) return // la X no arrastra
    drag.current = { y: e.clientY, t: performance.now(), dy: 0, id: e.pointerId, captured: false }
  }
  const onMove = (e: RPointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId || !panel.current) return
    const raw = e.clientY - d.y
    // se captura el dedo recién cuando de verdad arrastra (si no, se comería los toques)
    if (!d.captured) {
      if (Math.abs(raw) < 4) return
      d.captured = true
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    }
    // hacia arriba resiste (rubber band), hacia abajo sigue al dedo 1:1
    const dy = raw < 0 ? -(Math.abs(raw) * 40) / (40 + Math.abs(raw)) : raw
    d.dy = dy
    panel.current.style.transition = 'none'
    panel.current.style.transform = `translateY(${dy}px)`
  }
  const onUp = () => {
    const d = drag.current
    drag.current = null
    if (!d || !panel.current) return
    const v = d.dy / Math.max(1, performance.now() - d.t) // px/ms
    if (d.dy > 110 || (d.dy > 16 && v > 0.45)) {
      panel.current.style.transition = 'transform 240ms var(--ease-out)'
      panel.current.style.transform = 'translateY(100%)'
      onClose()
    } else {
      panel.current.style.transition = 'transform 420ms var(--ease-spring)'
      panel.current.style.transform = ''
    }
  }

  // en el body: ninguna tarjeta con transform/filtro puede atraparla, y los toques no suben a la tarjeta
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col justify-end" data-open={shown} onClick={(e) => e.stopPropagation()}>
      <div className="sheet-scrim absolute inset-0 bg-black/55" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="sheet-panel glass-chrome rim relative mx-auto w-full max-w-xl max-h-[88dvh] flex flex-col rounded-t-[32px] border-b-0 !bg-[rgb(22_25_31/0.78)]"
      >
        <div
          className="shrink-0 px-4 pt-2 pb-2 cursor-grab touch-none"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-white/25" />
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[21px] font-bold tracking-tight">{title}</h3>
            <button type="button" onClick={onClose} className="h-10 w-10 rounded-full bg-white/[0.1] flex items-center justify-center active:bg-white/20" aria-label="Cerrar">
              <X size={20} strokeWidth={2.4} />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto overscroll-contain px-4 pb-safe">
          {children}
          <div className="h-5" />
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function Header({ title, onBack, right, sub }: { title: string; onBack?: () => void; right?: ReactNode; sub?: string }) {
  return (
    <header className="sticky top-0 z-30 pt-safe bg-[rgb(8_10_14/0.55)] backdrop-blur-2xl backdrop-saturate-150 border-b border-white/[0.06] shadow-[0_8px_24px_-16px_rgb(0_0_0/0.8)]">
      <div className="flex items-center gap-1.5 px-2 py-2 min-h-[58px]">
        {onBack && (
          <button type="button" onClick={onBack} className="h-11 pl-1 pr-3 rounded-full text-lime-300 text-[17px] flex items-center active:bg-white/[0.08]" aria-label="Atrás">
            <ChevronLeft size={26} strokeWidth={2.4} />
            <span className="-ml-0.5">Atrás</span>
          </button>
        )}
        <div className="flex-1 min-w-0 px-1">
          <h1 className="text-[20px] font-bold tracking-tight truncate">{title}</h1>
          {sub && <div className="text-xs text-white/50 truncate num">{sub}</div>}
        </div>
        {right}
      </div>
    </header>
  )
}

/** Título grande de pestaña (como en iOS). */
export function PageTitle({ eyebrow, title, right }: { eyebrow?: ReactNode; title: string; right?: ReactNode }) {
  return (
    <div className="pt-safe">
      <div className="flex items-end justify-between gap-3 px-1.5 pt-3 pb-1">
        <div className="min-w-0">
          {eyebrow && <div className="text-[13px] font-semibold uppercase tracking-[0.09em] text-lime-300/80">{eyebrow}</div>}
          <h1 className="text-[32px] leading-[1.05] font-bold tracking-[-0.03em]">{title}</h1>
        </div>
        {right}
      </div>
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block mb-3">
      <span className="block text-sm text-white/55 mb-1.5 px-0.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-white/40 mt-1 px-0.5">{hint}</span>}
    </label>
  )
}

export const inputCls = 'w-full min-h-[50px] rounded-[16px] bg-white/[0.06] border border-white/[0.1] px-3.5 text-lg text-white placeholder:text-white/30 shadow-[inset_0_1px_3px_rgb(0_0_0/0.3)] focus:outline-none focus:border-lime-300/70 focus:bg-white/[0.09] transition-[border-color,background-color] duration-200'

const TONES = {
  info: { tint: '56 189 248', icon: Info, cls: 'text-sky-300' },
  warn: { tint: '251 191 36', icon: TriangleAlert, cls: 'text-amber-300' },
  good: { tint: '163 230 53', icon: Flame, cls: 'text-lime-300' },
  bad: { tint: '251 113 133', icon: OctagonAlert, cls: 'text-rose-300' },
}

export function Alert({ tone = 'info', title, children, actions, onDismiss }: {
  tone?: 'info' | 'warn' | 'good' | 'bad'
  title: string
  children?: ReactNode
  actions?: ReactNode
  onDismiss?: () => void
}) {
  const t = TONES[tone]
  const Icon = t.icon
  return (
    <div
      className="rim relative rounded-[24px] border p-3.5 animate-rise"
      style={{
        background: `linear-gradient(135deg, rgb(${t.tint} / 0.16), rgb(255 255 255 / 0.03) 62%)`,
        borderColor: `rgb(${t.tint} / 0.22)`,
        boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.08), 0 16px 36px -24px rgb(${t.tint} / 0.6)`,
      }}
    >
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 h-8 w-8 shrink-0 rounded-full flex items-center justify-center ${t.cls}`} style={{ background: `rgb(${t.tint} / 0.16)` }}>
          <Icon size={18} strokeWidth={2.3} />
        </span>
        <div className="flex-1 min-w-0">
          <div className="font-semibold leading-6">{title}</div>
          {children && <div className="text-sm text-white/70 mt-0.5 leading-snug">{children}</div>}
          {actions && <div className="flex flex-wrap gap-2 mt-2.5">{actions}</div>}
        </div>
        {onDismiss && (
          <button type="button" onClick={onDismiss} className="h-9 w-9 -mr-1 -mt-1 rounded-full text-white/45 flex items-center justify-center active:bg-white/10" aria-label="Ocultar">
            <X size={18} />
          </button>
        )}
      </div>
    </div>
  )
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-[20px] bg-white/[0.05] border border-white/[0.06] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] p-3">
      <div className="text-xs text-white/50">{label}</div>
      <div className="text-[26px] font-semibold num leading-tight mt-0.5">{value}</div>
      {sub && <div className="text-xs text-white/45">{sub}</div>}
    </div>
  )
}

/** Control segmentado con "lente" de vidrio que se desliza con resorte. */
export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  const wrap = useRef<HTMLDivElement>(null)
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null)
  useLayoutEffect(() => {
    const measure = () => {
      const el = wrap.current?.querySelector<HTMLButtonElement>(`[data-v="${CSS.escape(value)}"]`)
      if (el) setThumb({ x: el.offsetLeft, w: el.offsetWidth })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [value, options.length])
  return (
    <div ref={wrap} className="relative flex gap-1 overflow-x-auto rounded-full bg-white/[0.06] border border-white/[0.07] p-1 no-scrollbar shadow-[inset_0_1px_3px_rgb(0_0_0/0.3)]">
      {thumb && (
        <div
          className="seg-thumb absolute top-1 bottom-1 left-0 rounded-full bg-white/[0.16] border border-white/[0.12] shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_6px_16px_-6px_rgb(0_0_0/0.6)]"
          style={{ transform: `translateX(${thumb.x}px)`, width: thumb.w }}
        />
      )}
      {options.map((o) => (
        <button
          key={o.value}
          data-v={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`relative z-10 min-h-[42px] shrink-0 grow rounded-full px-3.5 text-[15px] no-press ${value === o.value ? 'text-white font-semibold' : 'text-white/55'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-[24px] border border-dashed border-white/15 bg-white/[0.02] p-6 text-center text-white/50">{children}</div>
}

/** Número que sube desde 0 (para momentos de logro; sin animación si el sistema pide menos movimiento). */
export function CountUp({ value, format = (n: number) => String(Math.round(n)), duration = 900 }: { value: number; format?: (n: number) => string; duration?: number }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setN(value); return }
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration)
      setN(value * (1 - Math.pow(1 - p, 4)))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return <>{format(n)}</>
}

/** Pastilla pequeña de dato (racha, etiquetas). */
export function Chip({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'lime' | 'amber' | 'sky' }) {
  const cls = {
    neutral: 'bg-white/[0.07] border-white/[0.08] text-white/80',
    lime: 'bg-lime-300/[0.12] border-lime-300/25 text-lime-200',
    amber: 'bg-amber-300/[0.12] border-amber-300/25 text-amber-200',
    sky: 'bg-sky-300/[0.12] border-sky-300/25 text-sky-200',
  }[tone]
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[13px] font-medium num ${cls}`}>{children}</span>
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
      enterKeyHint="done"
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
