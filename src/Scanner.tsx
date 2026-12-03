import { useEffect, useRef, useState } from 'preact/hooks'
import { Px } from './IconPicker.tsx'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { normBarcode, validBarcode } from './logic.ts'

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as const
type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }

// Native detector on Chrome Android; ZXing WebAssembly elsewhere (Safari iPhone).
// The .wasm is bundled with the app (not fetched from a CDN) so scanning works offline.
let cached: Promise<Detector> | undefined
const getDetector = () => cached ??= (async () => {
  const Native = (globalThis as any).BarcodeDetector
  if (Native && (await Native.getSupportedFormats()).includes('ean_13')) return new Native({ formats: FORMATS })
  const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill')
  prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => path.endsWith('.wasm') ? wasmUrl : prefix + path } })
  return new BarcodeDetector({ formats: [...FORMATS] })
})()

const firstValid = (codes: { rawValue: string }[]) => codes.map(c => c.rawValue).find(validBarcode)

const CAMERA_ERRORS: Record<string, string> = {
  NotAllowedError: "Caméra refusée. Autorise-la pour ce site (icône à gauche de l'adresse, ou réglages du navigateur), ou utilise la photo / la saisie ci-dessous.",
  NotFoundError: 'Aucune caméra trouvée. Utilise la saisie du code ci-dessous.',
  NotReadableError: 'La caméra est utilisée par une autre application.',
}

export function Scanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const track = useRef<MediaStreamTrack>(undefined)
  const [msg, setMsg] = useState('Vise le code-barres, bien à plat et éclairé.')
  const [torch, setTorch] = useState<boolean | null>(null) // null = not supported
  const [manual, setManual] = useState('')
  const done = useRef(false)
  const finish = (raw: string) => { if (!done.current) { done.current = true; navigator.vibrate?.(60); onCode(normBarcode(raw)) } }

  useEffect(() => {
    let stream: MediaStream | undefined, timer = 0, hint = 0, stopped = false
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false })
        if (stopped) return stream.getTracks().forEach(t => t.stop())
        track.current = stream.getVideoTracks()[0]
        if ((track.current.getCapabilities?.() as any)?.torch) setTorch(false)
        video.current!.srcObject = stream
        await video.current!.play()
        const det = await getDetector()
        timer = setInterval(async () => {
          if (video.current?.readyState !== 4) return
          const code = firstValid(await det.detect(video.current).catch(() => []))
          if (code) finish(code)
        }, 300)
        hint = setTimeout(() => setMsg('Toujours rien ? Rapproche-toi, évite les reflets, allume la lampe — ou prends une photo du code, ou tape les chiffres.'), 15000)
      } catch (e) {
        setMsg(CAMERA_ERRORS[(e as Error).name] ?? 'Caméra indisponible : ' + (e as Error).message)
      }
    })()
    return () => { stopped = true; clearInterval(timer); clearTimeout(hint); stream?.getTracks().forEach(t => t.stop()) }
  }, [])

  const toggleTorch = async () => {
    const on = !torch
    await track.current?.applyConstraints({ advanced: [{ torch: on } as any] }).then(() => setTorch(on)).catch(() => setTorch(null))
  }
  const fromPhoto = async (file?: File) => {
    if (!file) return
    setMsg('Lecture de la photo…')
    try {
      const code = firstValid(await (await getDetector()).detect(await createImageBitmap(file)))
      code ? finish(code) : setMsg("Aucun code lisible sur la photo. Essaie plus près et net, ou tape les chiffres.")
    } catch (e) { setMsg('Photo illisible : ' + (e as Error).message) }
  }
  const ok = validBarcode(manual)

  return <div class="modal"><div class="panel">
    <div class="row"><h2 class="grow">Scanner</h2><button class="btn" onClick={onClose}>Fermer</button></div>
    <video ref={video} playsInline muted style={{ width: '100%', maxHeight: '45vh', background: '#000', objectFit: 'cover' }} />
    <p>{msg}</p>
    <div class="row">
      {torch !== null && <button class={'btn' + (torch ? ' on' : '')} onClick={toggleTorch}><Px id="frontale" /> Lampe</button>}
      <label class="btn"><Px id="appareilPhoto" /> Photo du code<input type="file" accept="image/*" capture="environment" hidden onChange={e => fromPhoto(e.currentTarget.files?.[0])} /></label>
    </div>
    <label class="f" style={{ marginTop: '8px' }}>Ou tape les chiffres sous le code-barres
      <input inputMode="numeric" value={manual} onInput={e => setManual(e.currentTarget.value.replace(/\D/g, ''))} /></label>
    {manual.length >= 8 && !ok && <p class="muted">Code incomplet ou faux (vérifie le dernier chiffre).</p>}
    <button class="btn" disabled={!ok} onClick={() => finish(manual)}>Valider le code</button>
  </div></div>
}
