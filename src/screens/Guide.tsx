// Guía: cómo entrena JD con el profe, a mano en el gym.
import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Header } from '../components/ui'
import { useNav } from '../lib/nav'

function Block({ title, children, open: o = false }: { title: string; children: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(o)
  return (
    <div className="glass rim rounded-[24px]">
      <button type="button" className="w-full min-h-[52px] px-4 flex justify-between items-center text-left font-semibold" onClick={() => setOpen(!open)}>
        {title}<ChevronDown size={20} className={`text-white/40 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-4 pb-4 text-[15px] leading-relaxed text-white/75 space-y-2 animate-rise">{children}</div>}
    </div>
  )
}

export default function GuideScreen() {
  const nav = useNav()
  return (
    <div className="pb-24">
      <Header title="Guía" onBack={nav.pop} />
      <div className="p-3 space-y-2">
        <Block title="🏋️ Cómo entrenas con el profe" open>
          <ol className="list-decimal pl-5 space-y-1.5">
            <li><b>Calienta 5–8 min:</b> caminadora o elíptica suave, círculos de hombros y 1–2 series ligeras del primer ejercicio.</li>
            <li><b>3 series de 12–15:</b> así lo arma el profe, casi todo en máquinas y poleas. La app lo pone solo.</li>
            <li><b>Técnica primero:</b> sube en 1 s, aprieta el músculo y baja lento en 2 s, como en la animación. Termina la serie con 1–2 repeticiones en reserva, sin perder la forma.</li>
            <li><b>Descansa 1–2 min</b> entre series: el temporizador arranca solo al marcar ✓.</li>
            <li><b>Anota el peso</b> que te puso el profe y el ajuste de la máquina (asiento, altura). La próxima vez la app te lo recuerda.</li>
            <li><b>Progresa:</b> cuando hagas 15 en las 3 series, sube una placa la próxima vez (la app te avisa).</li>
            <li><b>¿Máquina ocupada?</b> En “Agregar” salen arriba otras del mismo músculo.</li>
          </ol>
          <p><b>Codo derecho:</b> si la molestia del tendón aumenta, avísale al profe y baja el peso en bíceps y tríceps.</p>
        </Block>
        <Block title="🎬 Las animaciones">
          <p>Cada ejercicio trae una animación de cómo se hace: toca la miniatura para verla en grande, con el músculo que trabaja, las fases (subir, apretar, bajar) y 3 claves de técnica. Toca la animación para pausarla.</p>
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
