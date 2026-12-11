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
        <Block title="✋ Porciones con la mano (por comida, 4 comidas)">
          <ul className="space-y-1">
            <li><b>Proteína:</b> 1–2 palmas (≈24 g c/u). Pollo, pescado, huevos, atún, carne magra, yogur griego, queso fresco.</li>
            <li><b>Verduras:</b> 2 puños (≈1 taza c/u). Ensalada, brócoli, zanahoria, vainita, tomate, pepino.</li>
            <li><b>Carbohidratos:</b> 2 manos ahuecadas (½ taza de arroz o menestra, 1 fruta o 1 papa). Arroz, papa, camote, quinua, avena, menestras, fruta.</li>
            <li><b>Grasas:</b> 2 pulgares (≈1 cucharada). Palta, aceite de oliva, maní, almendras.</li>
          </ul>
          <p><b>Para bajar grasa:</b> en 1 comida al día quita 1 mano de carbohidrato o 1 pulgar de grasa. Deja completa la comida de después de entrenar.</p>
        </Block>
        <Block title="🥩 Proteína">
          <p>1.6–2 g por kilo al día: con 74 kg son 120–150 g (5–6 palmas). Más de 1.6 g/kg no suma más músculo. Repártela en 20–40 g por comida, cada 3–4 horas. Un huevo ≈ 6 g.</p>
        </Block>
        <Block title="✅ Come más / ❌ Reduce">
          <p><b>Más:</b> proteína en cada comida (también en el desayuno), frutas y verduras todos los días, menestras (lentejas, frejoles, garbanzos), agua ≈2.5 L (más los días que corres).</p>
          <p><b>Reduce:</b> gaseosas y bebidas azucaradas (una lata ≈40 g de azúcar; el tope es ≈50 g/día), ultraprocesados (embutidos, galletas rellenas, snacks), frituras (salchipapa, broaster, papas fritas, chicharrón), arroz/pan/fideos con moderación, alcohol (reduce la construcción de músculo).</p>
        </Block>
        <Block title="🔄 Cambios fáciles">
          <ul className="space-y-1">
            <li>Gaseosa o jugo → agua, agua con limón o gaseosa zero</li>
            <li>Pan con mantequilla → pan integral con huevo, palta o pollo</li>
            <li>Galletas o snacks → fruta, yogur griego o un puñado de maní</li>
            <li>Papas fritas → papa sancochada, al horno o camote</li>
            <li>Pollo broaster → pollo a la brasa sin piel, con ensalada y pocas papas</li>
            <li>Jugo de fruta → la fruta entera</li>
            <li>Cereal azucarado → avena con fruta</li>
          </ul>
          <p><b>Huevos en el desayuno: mantenlos.</b> Cambia lo que los acompaña (pan blanco, mantequilla, jugo).</p>
        </Block>
        <Block title="🕗 Horarios (entrenando de noche)">
          <ul className="space-y-1">
            <li><b>7–9 a. m. Desayuno:</b> 2–3 huevos + pan integral o avena + 1 fruta.</li>
            <li><b>1–2 p. m. Almuerzo:</b> plato con la regla de la mano.</li>
            <li><b>1–2 h antes de entrenar:</b> algo ligero con carbohidrato y proteína (plátano + yogur griego, o pan integral con pollo o atún).</li>
            <li><b>Hasta 2 h después:</b> cena con proteína + verduras + carbohidrato. Si va a tardar, batido al salir.</li>
            <li><b>Sueño:</b> 7 horas o más.</li>
          </ul>
        </Block>
        <Block title="💊 Suplementos">
          <p><b>Creatina monohidratada:</b> 3–5 g todos los días (también los de descanso), sin fase de carga, a la hora que no se te olvide. Puede sumar algo de agua al peso; no aumenta la grasa. A esa dosis no se ha visto daño renal en personas sanas.</p>
          <p><b>Proteína en polvo (whey):</b> para completar la proteína cuando no llegas con comida. 1 scoop (20–25 g) después de entrenar o cuando falte. Si la leche te cae mal, whey isolate. No reemplaza comidas.</p>
        </Block>
        <Block title="📏 Cómo medir si funciona">
          <ul className="space-y-1">
            <li><b>Cintura</b> (lo que manda): a la altura del ombligo, cada 2 semanas, en ayunas.</li>
            <li><b>Peso:</b> 1 vez por semana, en ayunas, el mismo día. Para recomposición, como máximo 0.25–0.4 kg por semana.</li>
            <li>Las primeras semanas el peso puede moverse poco (agua de la creatina, músculo nuevo): guíate por la cintura.</li>
            <li><b>Cargas:</b> si los pesos suben, estás ganando fuerza y músculo.</li>
            <li><b>Fotos:</b> frente, lado y espalda cada 4 semanas, con la misma luz.</li>
            <li><b>Ajuste:</b> si en 3 semanas la cintura no baja, quita 1 mano de carbohidrato en una comida más.</li>
          </ul>
        </Block>
        <Block title="🏃 Miércoles: correr">
          <p>Hasta 1 h 30 min. Las primeras semanas alterna trote y caminata (3 min trotando, 1 caminando) y sube poco a poco. Ritmo en el que puedas hablar con frases cortas. Combinar cardio y pesas no quita músculo; lo que más define la grasa que bajas es la comida. Los fines de semana, caminar cuenta como actividad.</p>
        </Block>
      </div>
    </div>
  )
}
