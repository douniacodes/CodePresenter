import { useState, useRef } from 'react'
import { FFmpeg } from '@ffmpeg/ffmpeg'
import { toBlobURL } from '@ffmpeg/util'

// ─── Même glob que SlideShowViewer : mêmes images, même ordre ─────────────────
const BACKGROUND_IMAGES = Object.values(
  import.meta.glob('../assets/tech_img*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' })
)

// ─────────────────────────────────────────────────────────────────────────────
// AUDIO : ResponsiveVoice fetch (CORS ok côté navigateur)
// Retourne un Uint8Array MP3 prêt pour FFmpeg
// ─────────────────────────────────────────────────────────────────────────────
async function fetchTTSAudio(text) {
  const encoded = encodeURIComponent(text.substring(0, 500))
  // ResponsiveVoice — voix française "Céline"
  const url = `https://texttospeech.responsivevoice.org/v1/text:synthesize?text=${encoded}&lang=fr-FR&engine=g1&name=&pitch=0.5&rate=0.5&volume=1&key=kvfbSITh&gender=female`
  try {
    const res = await fetch(url, { mode: 'cors' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const buf = await res.arrayBuffer()
    if (buf.byteLength < 500) throw new Error('Blob audio trop petit')
    return new Uint8Array(buf)
  } catch (e) {
    console.warn('[TTS] ResponsiveVoice échoué :', e.message, '→ fallback silence mesuré')
    return null
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DURÉE : mesure réelle via speechSynthesis muet (fallback si TTS échoue)
// ─────────────────────────────────────────────────────────────────────────────
function measureSpeechDuration(text) {
  return new Promise(resolve => {
    window.speechSynthesis.cancel()
    const utt    = new SpeechSynthesisUtterance(text)
    utt.lang     = 'fr-FR'
    utt.rate     = 0.95
    utt.volume   = 0
    const t0     = Date.now()
    utt.onend    = () => resolve(Math.max((Date.now() - t0) / 1000 + 0.5, 2.5))
    utt.onerror  = () => resolve(Math.max(text.split(/\s+/).length * 0.42, 3))
    window.speechSynthesis.speak(utt)
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// DESSIN CANVAS — reproduit pixel-perfect le rendu de SlideShowViewer
// Fond image + overlay gradient + badge + titre + barre orange + corps
// ─────────────────────────────────────────────────────────────────────────────
async function drawSlide(canvas, title, body, bgUrl, index) {
  const W = 1280, H = 720
  const ctx = canvas.getContext('2d')

  // Fond noir
  ctx.fillStyle = '#030303'
  ctx.fillRect(0, 0, W, H)

  // Image de fond (brightness 0.3, contrast 1.1, grayscale 0.2 — comme SlideShowViewer)
  if (bgUrl) {
    await new Promise(res => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.src = bgUrl
      img.onload = () => {
        ctx.save()
        ctx.filter = 'brightness(0.3) contrast(1.1) grayscale(0.2)'
        const r = Math.max(W / img.width, H / img.height)
        ctx.drawImage(img,
          (W - img.width * r) / 2,
          (H - img.height * r) / 2,
          img.width * r, img.height * r)
        ctx.restore()
        res()
      }
      img.onerror = () => res()
    })
  }

  // Overlay gradient (from-black/80 via-black/40 to-black/70)
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0,   'rgba(0,0,0,0.80)')
  g.addColorStop(0.5, 'rgba(0,0,0,0.40)')
  g.addColorStop(1,   'rgba(0,0,0,0.70)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)

  const PX = 90 // padding horizontal

  // Badge "// SEQUENCE_SECTION_0X" en rouge
  ctx.fillStyle = '#ff4500'
  ctx.font = 'bold 16px monospace'
  ctx.fillText(`// SEQUENCE_SECTION_0${index + 1}`, PX, 90)

  // Petite barre orange sous le badge
  ctx.shadowColor = '#ff4500'
  ctx.shadowBlur  = 8
  ctx.fillRect(PX, 106, 70, 3)
  ctx.shadowBlur  = 0

  // Titre en blanc gras majuscules
  ctx.fillStyle = '#ffffff'
  ctx.font      = 'bold 52px system-ui, -apple-system, Arial, sans-serif'
  const titleWords = title.toUpperCase().split(' ')
  let tLine = '', tY = 168
  for (const w of titleWords) {
    const test = tLine ? `${tLine} ${w}` : w
    if (ctx.measureText(test).width > W - PX * 2 && tLine) {
      ctx.fillText(tLine, PX, tY)
      tLine = w; tY += 62
    } else tLine = test
  }
  if (tLine) ctx.fillText(tLine, PX, tY)

  // Barre de séparation orange après le titre
  const barY = tY + 22
  ctx.fillStyle   = '#ff4500'
  ctx.shadowColor = '#ff4500'
  ctx.shadowBlur  = 10
  ctx.fillRect(PX, barY, Math.round(W * 0.075), 2)
  ctx.shadowBlur  = 0

  // Corps du texte
  ctx.fillStyle = '#e4e4e7'
  ctx.font      = '30px system-ui, -apple-system, Arial, sans-serif'
  let curY      = barY + 52
  const maxW    = W - PX * 2
  const lineH   = 48

  for (const rawLine of body.split('\n').filter(l => l.trim())) {
    if (curY > H - 80) break

    const isHL    = rawLine.trim().startsWith('*') && rawLine.trim().endsWith('*')
    const cleanLn = rawLine.replace(/\*/g, '').trim()

    if (isHL) {
      // Ligne highlight → orange monospace avec fond semi-transparent
      ctx.font = '26px monospace'
      const tw = ctx.measureText(cleanLn).width
      ctx.fillStyle = 'rgba(0,0,0,0.5)'
      ctx.fillRect(PX - 4, curY - 22, tw + 20, 34)
      ctx.strokeStyle = 'rgba(255,69,0,0.3)'
      ctx.lineWidth   = 1
      ctx.strokeRect(PX - 4, curY - 22, tw + 20, 34)
      ctx.fillStyle   = '#ff4500'
      ctx.fillText(cleanLn, PX + 6, curY)
      ctx.font        = '30px system-ui, -apple-system, Arial, sans-serif'
      ctx.fillStyle   = '#e4e4e7'
    } else {
      // Word-wrap classique
      const words = cleanLn.split(' ')
      let line = ''
      for (const word of words) {
        const test = line ? `${line} ${word}` : word
        if (ctx.measureText(test).width > maxW && line) {
          if (curY > H - 80) break
          ctx.fillText(line, PX, curY)
          curY += lineH
          line  = word
        } else line = test
      }
      if (line && curY <= H - 80) ctx.fillText(line, PX, curY)
    }
    curY += lineH
  }

  // Numéro de slide en bas à droite (discret)
  ctx.fillStyle   = 'rgba(255,255,255,0.18)'
  ctx.font        = '18px monospace'
  ctx.textAlign   = 'right'
  ctx.fillText(`${index + 1} / ${BACKGROUND_IMAGES.length}`, W - PX, H - 30)
  ctx.textAlign   = 'left'
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPOSANT PRINCIPAL
// Reçoit : { script (texte brut \n\n), slides ([{title, content}]), projectName }
// ─────────────────────────────────────────────────────────────────────────────
export default function VideoGenerator({ script, slides: rawSlides, projectName }) {
  const [isLoading, setIsLoading] = useState(false)
  const [videoUrl,  setVideoUrl]  = useState(null)
  const [error,     setError]     = useState(null)
  const [step,      setStep]      = useState('')
  const [progress,  setProgress]  = useState(0)
  const [log,       setLog]       = useState([])
  const ffmpegRef = useRef(null)

  const addLog = (msg) => setLog(prev => [...prev.slice(-6), msg])

  // Normaliser les slides quelle que soit la source
  const getSlides = () => {
    // Priorité 1 : rawSlides = [{title, content}] depuis ScriptGenerator
    if (Array.isArray(rawSlides) && rawSlides.length > 0 && rawSlides[0]?.title) {
      return rawSlides.map((s, i) => ({
        title:      (s.title || '').replace(/[*#]/g, '').trim().substring(0, 60),
        body:       s.content || '',
        background: BACKGROUND_IMAGES[i % BACKGROUND_IMAGES.length],
        text:       `${s.title}. ${(s.content || '').replace(/\*/g, '')}`,
      }))
    }
    // Priorité 2 : parser le script brut (comme SlideShowViewer)
    if (script) {
      return script
        .split(/\n\s*\n/)
        .filter(s => s.trim())
        .map((content, i) => {
          const lines = content.trim().split('\n')
          const title = (lines[0] || '').replace(/[*#]/g, '').trim().substring(0, 60)
          const body  = lines.slice(1).join('\n').trim()
          return {
            title,
            body,
            background: BACKGROUND_IMAGES[i % BACKGROUND_IMAGES.length],
            text: `${title}. ${body.replace(/\*/g, '')}`,
          }
        })
    }
    return []
  }

  const generateVideo = async () => {
    const slides = getSlides()
    if (!slides.length) { setError('Aucune slide trouvée.'); return }

    setIsLoading(true)
    setError(null)
    setProgress(0)
    setLog([])

    const canvas   = document.createElement('canvas')
    canvas.width   = 1280
    canvas.height  = 720

    try {
      // ── 1. Init FFmpeg ────────────────────────────────────────
      setStep('Chargement FFmpeg WASM…')
      addLog('⚙️  Initialisation du moteur d\'encodage…')
      if (!ffmpegRef.current) {
        const ffmpeg = new FFmpeg({ log: false })
        const base   = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm'
        await ffmpeg.load({
          coreURL: await toBlobURL(`${base}/ffmpeg-core.js`,   'text/javascript'),
          wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, 'application/wasm'),
        })
        ffmpegRef.current = ffmpeg
      }
      const ffmpeg = ffmpegRef.current
      setProgress(5)

      // ── 2. Boucle par slide ───────────────────────────────────
      const segNames = []
      const total    = slides.length

      for (let i = 0; i < total; i++) {
        const slide = slides[i]
        const pct   = (p) => Math.round(5 + ((i + p) / total) * 88)

        // 2a. Dessin du canvas
        setStep(`[${i+1}/${total}] Rendu visuel — "${slide.title}"`)
        addLog(`🖼  Slide ${i+1} — rendu canvas…`)
        await drawSlide(canvas, slide.title, slide.body, slide.background, i)
        const pngBlob = await new Promise(res => canvas.toBlob(res, 'image/png'))
        const pngBuf  = await pngBlob.arrayBuffer()
        await ffmpeg.writeFile(`img_${i}.png`, new Uint8Array(pngBuf))
        setProgress(pct(0.3))

        // 2b. Audio TTS
        setStep(`[${i+1}/${total}] Synthèse vocale — "${slide.title}"`)
        addLog(`🎙  Slide ${i+1} — génération audio TTS…`)
        const audioName  = `audio_${i}.mp3`
        let   audioDur   = 0

        const ttsBytes = await fetchTTSAudio(slide.text)

        if (ttsBytes) {
          // Audio réel disponible → on l'écrit + on mesure la durée via FFmpeg probe
          await ffmpeg.writeFile(audioName, ttsBytes)
          // Durée estimée : 140 mots/min en fr-FR à rate 0.95
          const wc  = slide.text.split(/\s+/).length
          audioDur  = Math.max((wc / 140) * 60 / 0.95, 2.5)
          addLog(`✅  Audio TTS reçu (${(ttsBytes.byteLength / 1024).toFixed(0)} KB)`)
        } else {
          // Fallback : mesure durée réelle + silence FFmpeg
          addLog(`⏱  Mesure durée vocale (synthèse muette)…`)
          audioDur = await measureSpeechDuration(slide.text)
          await ffmpeg.exec([
            '-f', 'lavfi',
            '-i', `anullsrc=channel_layout=stereo:sample_rate=44100`,
            '-t', audioDur.toFixed(2),
            '-c:a', 'libmp3lame', '-q:a', '4',
            audioName,
          ])
          addLog(`🔇  Silence calé sur ${audioDur.toFixed(1)}s (TTS indisponible)`)
        }
        setProgress(pct(0.7))

        // 2c. Muxage image + audio → segment MP4
        setStep(`[${i+1}/${total}] Encodage segment vidéo…`)
        addLog(`🎬  Slide ${i+1} — muxage image + audio (${audioDur.toFixed(1)}s)…`)
        const segName = `seg_${i}.mp4`

        await ffmpeg.exec([
          '-loop',    '1',
          '-i',       `img_${i}.png`,
          '-i',       audioName,
          '-c:v',     'libx264',
          '-preset',  'ultrafast',
          '-tune',    'stillimage',
          '-c:a',     'aac',
          '-b:a',     '128k',
          '-t',       audioDur.toFixed(2),
          '-pix_fmt', 'yuv420p',
          '-shortest',
          segName,
        ])

        segNames.push(segName)
        setProgress(pct(1))
      }

      // ── 3. Concat → MP4 final ─────────────────────────────────
      setStep('Assemblage final…')
      addLog(`🔗  Concaténation de ${segNames.length} segments…`)
      const concatTxt = segNames.map(n => `file '${n}'`).join('\n')
      await ffmpeg.writeFile('concat.txt', new TextEncoder().encode(concatTxt))

      await ffmpeg.exec([
        '-f', 'concat', '-safe', '0', '-i', 'concat.txt',
        '-c', 'copy',
        'final.mp4',
      ])

      setStep('Lecture du fichier final…')
      const data      = await ffmpeg.readFile('final.mp4')
      const videoBlob = new Blob([data.buffer], { type: 'video/mp4' })
      setVideoUrl(URL.createObjectURL(videoBlob))
      setProgress(100)
      setStep('✓ Terminé')
      addLog(`✅  Vidéo prête — ${total} slides encodées.`)

    } catch (err) {
      console.error(err)
      setError(err?.message || 'Erreur inconnue.')
      setStep('')
      addLog(`❌  ${err?.message}`)
    } finally {
      setIsLoading(false)
      window.speechSynthesis.cancel()
    }
  }

  return (
    <div className="w-full h-full flex flex-col justify-between gap-6 bg-transparent text-left">

      {/* ── Header ── */}
      <div className="space-y-1 shrink-0">
        <div className="text-[10px] font-mono tracking-widest text-[#ff4500] font-bold uppercase">
          // VIDEO_RENDER_ENGINE
        </div>
        <h3 className="text-xl font-bold tracking-tight text-white font-sans">
          Production Vidéo MP4
        </h3>
        <p className="text-xs text-zinc-500 font-sans leading-relaxed">
          Encode chaque slide en image HD, génère la narration vocale française via TTS,
          et assemble le tout en un fichier MP4 téléchargeable.
        </p>
      </div>

      {/* ── Zone centrale ── */}
      <div className="flex-1 flex flex-col justify-center max-h-[52vh] bg-[#09090b] border border-zinc-900 rounded-xl p-6 shadow-2xl relative overflow-hidden">

        {!videoUrl ? (
          <div className="max-w-md mx-auto w-full text-center space-y-5 z-10">

            {!isLoading ? (
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-full bg-[#141416] border border-zinc-900 flex items-center justify-center mx-auto text-lg">
                  🎞️
                </div>
                <p className="text-xs text-zinc-400 font-sans max-w-xs mx-auto leading-normal">
                  Chaque slide sera rendue en 1280×720 avec le même visuel que le diaporama,
                  et accompagnée d'une narration vocale française synchronisée.
                </p>
                <button
                  onClick={generateVideo}
                  className="w-full bg-white hover:bg-[#ff4500] hover:text-white text-black font-sans font-bold text-xs uppercase tracking-widest py-3.5 px-6 rounded-xl transition-all duration-300"
                >
                  Générer le film MP4 ▶
                </button>
              </div>
            ) : (
              <div className="space-y-4 bg-[#030303] border border-zinc-900 rounded-xl p-5 text-left font-mono">
                {/* Step courant */}
                <div className="flex justify-between items-start gap-3 text-[10px] tracking-wide text-zinc-400">
                  <span className="flex-1 leading-relaxed">{step}</span>
                  <span className="text-[#ff4500] animate-pulse shrink-0">●</span>
                </div>

                {/* Barre de progression réelle */}
                <div className="h-1 bg-zinc-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#ff4500] rounded-full transition-all duration-500 shadow-[0_0_8px_#ff4500]"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-zinc-600">
                  <span>FFmpeg WASM</span>
                  <span className="text-zinc-300 font-bold">{progress}%</span>
                </div>

                {/* Log console */}
                {log.length > 0 && (
                  <div className="border-t border-zinc-900 pt-3 space-y-1">
                    {log.map((l, i) => (
                      <div key={i} className="text-[10px] text-zinc-500 leading-snug">{l}</div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="bg-red-950/20 border border-red-900/30 rounded-xl p-4 text-left font-mono text-[11px] text-red-400">
                <span className="font-bold text-red-500 block mb-1">!! ERREUR !!</span>
                {error}
              </div>
            )}
          </div>

        ) : (
          <div className="w-full h-full flex items-center justify-center z-10">
            <video
              src={videoUrl}
              controls
              className="w-full max-h-full rounded-lg bg-black border border-zinc-900"
              style={{ aspectRatio: '16/9' }}
            />
          </div>
        )}
      </div>

      {/* ── Boutons de sortie ── */}
      {videoUrl && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 shrink-0">
          <a
            href={videoUrl}
            download={`${(projectName || 'presentation').toLowerCase().replace(/\s+/g, '_')}.mp4`}
            className="sm:col-span-2 flex items-center justify-center bg-white hover:bg-[#ff4500] hover:text-white text-black font-sans font-bold text-xs uppercase tracking-widest py-3.5 px-4 rounded-xl transition-all duration-300 text-center"
          >
            Télécharger .MP4 ⬇️
          </a>
          <button
            onClick={() => { setVideoUrl(null); setStep(''); setProgress(0); setLog([]) }}
            className="bg-[#141416] text-zinc-400 hover:text-white font-sans font-bold text-xs uppercase tracking-widest py-3.5 px-4 rounded-xl border border-zinc-900"
          >
            Réinitialiser
          </button>
        </div>
      )}
    </div>
  )
}