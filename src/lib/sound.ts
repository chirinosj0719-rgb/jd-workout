// Sonido y vibración. En iPhone no existe la vibración web (navigator.vibrate), así que suena un pitido.
let ctx: AudioContext | null = null

/** Hay que llamarlo dentro de un toque del usuario para que iOS deje sonar después. */
export function unlockAudio() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    if (!ctx) ctx = new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    // sonido mudo para "despertar" el audio en iOS
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    g.gain.value = 0
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.01)
  } catch { /* sin audio */ }
}

export function beep(times = 3, freq = 880) {
  try {
    if (!ctx) unlockAudio()
    if (!ctx) return
    const t0 = ctx.currentTime
    for (let i = 0; i < times; i++) {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = 'square'
      o.frequency.value = freq
      g.gain.setValueAtTime(0.0001, t0 + i * 0.3)
      g.gain.exponentialRampToValueAtTime(0.25, t0 + i * 0.3 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.3 + 0.2)
      o.connect(g).connect(ctx.destination)
      o.start(t0 + i * 0.3)
      o.stop(t0 + i * 0.3 + 0.22)
    }
  } catch { /* sin audio */ }
}

export function vibrate(pattern: number | number[] = [300, 120, 300]) {
  try {
    if ('vibrate' in navigator) navigator.vibrate(pattern)
  } catch { /* no soportado */ }
}

/** Mantiene la pantalla encendida (si el navegador lo permite). */
let lock: { release: () => Promise<void> } | null = null
export async function keepAwake(on: boolean) {
  try {
    const wl = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
    if (on && wl && !lock) lock = await wl.request('screen')
    if (!on && lock) { await lock.release(); lock = null }
  } catch { lock = null }
}
export function resetWakeLock() {
  lock = null
}
