import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { toast } from './lib/toast'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/instrument-sans'
import './index.css'

// Without this, a file dropped outside a drop zone makes the window navigate to it.
const isFileDrag = (e: DragEvent): boolean => !!e.dataTransfer?.types.includes('Files')
window.addEventListener('dragover', (e) => isFileDrag(e) && e.preventDefault())
window.addEventListener('drop', (e) => isFileDrag(e) && e.preventDefault())

// A failed backend call should never fail silently; Electron prefixes IPC errors with the channel name.
window.addEventListener('unhandledrejection', (e) => {
  const msg = String((e.reason as Error | undefined)?.message ?? e.reason ?? '')
  toast.error('Something went wrong', { text: msg.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') })
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
