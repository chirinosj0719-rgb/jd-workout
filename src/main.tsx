import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

const root = createRoot(document.getElementById('root')!)
// página de prueba de las animaciones (solo en desarrollo: ?demos)
if (import.meta.env.DEV && new URLSearchParams(location.search).has('demos')) {
  void import('./demo/DemoGrid').then(({ default: DemoGrid }) => root.render(<DemoGrid />))
} else {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
