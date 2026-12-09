import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setupWorker } from 'msw/browser'
import { sampleDatasets } from '@dashboard/mocks'
import { createHandlers } from '@dashboard/mocks/msw'
import '@dashboard/react/styles.css'
import '@dashboard/widgets/styles.css'
import '@dashboard/grid/styles.css'
import '@dashboard/editor/styles.css'
import './app.css'
import { App } from './App'
import { samples } from './samples'

async function start() {
  // Dashboard Server REST를 브라우저 안에서 흉내 낸다. 지연 300ms로 로딩 상태도 보이게 한다.
  const worker = setupWorker(...createHandlers({ datasets: sampleDatasets(), dashboards: samples, latencyMs: 300 }))
  await worker.start({ onUnhandledRequest: 'bypass', quiet: true })

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void start()
