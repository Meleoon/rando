import { render } from 'preact'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import { App } from './app.tsx'

registerSW({ immediate: true })
// Ask the browser not to evict our data under storage pressure (granted for installed apps).
navigator.storage?.persist?.()

render(<App />, document.getElementById('app')!)
