import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/instrument-sans'
import './index.css'

// Without this, a file dropped outside a drop zone makes the window navigate to it.
const isFileDrag = (e: DragEvent): boolean => !!e.dataTransfer?.types.includes('Files')
window.addEventListener('dragover', (e) => isFileDrag(e) && e.preventDefault())
window.addEventListener('drop', (e) => isFileDrag(e) && e.preventDefault())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
