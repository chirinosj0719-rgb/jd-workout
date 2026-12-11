// Guía: lo esencial del PDF a mano, en el gym.
import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Header } from '../components/ui'
import { useNav } from '../lib/nav'

function Block({ title, children, open: o = false }: { title: string; children: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(o)
  return (
    <div className="rounded-2xl bg-neutral-900 border border-neutral-800">
      <button type="button" className="w-full min-h-[52px] px-4 flex justify-between items-center text-left font-semibold" onClick={() => setOpen(!open)}>
        {title}<ChevronDown size={20} className={`text-white/40 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-4 pb-4 text-[15px] text-neutral-300 space-y-2">{children}</div>}
    </div>
  )
}

export default function GuideScreen() {
  const nav = useNav()
  return (
    <div className="pb-24">
      <Header title="Guía" onBack={nav.pop} />
      <div className="p-3 space-y-2">
        <Block title="🏋️ Cómo hacer cada sesión" open>
          <ol className="list-decimal pl-5 space-y-1">
            <li><b>Calienta 5–8 min:</b> caminadora o elíptica suave, círculos de hombros y 1–2 series ligeras del primer ejercicio.</li>
            <li><b>Al fallo:</b> la serie termina cuando no sale otra repetición con buena técnica.</li>
            <li><b>Seguridad con barra:</b> en press banca, remo con barra y press militar, no vayas al fallo sin alguien que te asista o sin barras de seguridad.</li>
            <li><b>Repeticiones:</b> 8–12 en los grandes (los primeros de cada día), 10–15 en los aislados.</li>
            <li><b>Descansa 1–2 min</b> entre series.</li>
            <li><b>Progresa:</b> cuando llegues al tope del rango en todas las series, sube un poco el peso la siguiente sesión (la app te avisa).</li>
            <li><b>Anota</b> peso y repeticiones de cada serie.</li>
            <li><b>El primer día</b>, pide al personal del gym que te ayude a regular las máquinas.</li>
          </ol>
          <p><b>Codo derecho:</b> si la molestia del tendón aumenta, lo primero que recortas es el viernes.</p>
        </Block>
        <Block title="🎥 Cómo elegir videos">
          <p>Cada ejercicio trae su búsqueda de TikTok y YouTube. Elige videos donde se vea el ejercicio <b>completo, de perfil y con peso controlado</b>. Cuando uno te sirva, guárdalo con <b>+ Video</b>: saldrá primero en la tarjeta.</p>
          <p>Para explicaciones más largas en YouTube: <a className="text-lime-400 underline" href="https://www.youtube.com/@JeffNippard" target="_blank" rel="noreferrer">Jeff Nippard</a> (inglés) y <a className="text-lime-400 underline" href="https://www.youtube.com/@PowerExplosive" target="_blank" rel="noreferrer">PowerExplosive</a> (español).</p>
        </Block>
        <Block title="🏃 Miércoles: correr">
          <p>Hasta 1 h 30 min. Las primeras semanas alterna trote y caminata (3 min trotando, 1 caminando) y sube poco a poco. Ritmo en el que puedas hablar con frases cortas. Combinar cardio y pesas no quita músculo. Los fines de semana, caminar cuenta como actividad.</p>
        </Block>
      </div>
    </div>
  )
}
