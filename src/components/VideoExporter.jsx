import { useState, useRef, useMemo } from 'react'
import { FFmpeg } from '@ffmpeg/ffmpeg'
import { toBlobURL } from '@ffmpeg/util'

const BACKGROUND_IMAGES = Object.values(
  import.meta.glob('../assets/tech_img*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' })
)

function concatUint8Arrays(arrays) {
  const totalLength = arrays.reduce((acc, val) => acc + val.length, 0)
  const result = new Uint8Array(totalLength)
  let offset = 0
  for (const array of arrays) {
    result.set(array, offset)
    offset += array.length
  }
  return result
}

function chunkText(text, maxLen = 200) {
  if (text.length <= maxLen) return [text]
  const chunks = []
  let remaining = text
  while (remaining.length > maxLen) {
    let cut = remaining.lastIndexOf(' ', maxLen)
    if (cut <= 0) cut = maxLen
    chunks.push(remaining.slice(0, cut))
    remaining = remaining.slice(cut).trimStart()
  }
  if (remaining) chunks.push(remaining)
  return chunks
}

function getAudioDuration(arrayBuffer) {
  return new Promise((resolve) => {
    const blob = new Blob([arrayBuffer], { type: 'audio/mp3' })
    const audio = new Audio()
    audio.src = URL.createObjectURL(blob)
    audio.addEventListener('loadedmetadata', () => {
      resolve(audio.duration)
    })
    audio.addEventListener('error', () => {
      resolve(0)
    })
  })
}

// ─── DESSIN CANVAS : Rendus Dark Neon (Créatif) ───────────────────────────────
async function drawSlideCanvas(canvas, title, body, bgUrl) {
  const W = 1280
  const H = 720
  const ctx = canvas.getContext('2d')

  // Fond noir par défaut
  ctx.fillStyle = '#0a0a0f'
  ctx.fillRect(0, 0, W, H)

  // Image de fond
  if (bgUrl) {
    await new Promise((res) => {
      const img = new Image()
      img.src = bgUrl
      img.onload = () => {
        ctx.save()
        ctx.filter = 'brightness(0.7) saturate(1.2)'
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

  // Filtre sombre dégradé
  const bgGradient = ctx.createLinearGradient(0, H, 0, 0)
  bgGradient.addColorStop(0, 'rgba(0,0,0,0.8)')
  bgGradient.addColorStop(0.5, 'rgba(0,0,0,0.2)')
  bgGradient.addColorStop(1, 'rgba(0,0,0,0.4)')
  ctx.fillStyle = bgGradient
  ctx.fillRect(0, 0, W, H)

  // Carte Dark Glassmorphism
  const cardW = Math.round(W * 0.88)
  const cardH = Math.round(H * 0.8)
  const cardX = (W - cardW) / 2
  const cardY = (H - cardH) / 2

  // Ombre de la carte
  ctx.shadowColor = 'rgba(0,0,0,0.8)'
  ctx.shadowBlur = 50
  ctx.shadowOffsetY = 20
  ctx.fillStyle = 'rgba(18, 18, 26, 0.75)'
  
  ctx.beginPath()
  ctx.roundRect(cardX, cardY, cardW, cardH, 24)
  ctx.fill()

  // Bordure
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'
  ctx.lineWidth = 1
  ctx.stroke()

  const paddingX = cardX + 70
  let curY = cardY + 90

  // Titre principal
  ctx.shadowColor = 'rgba(0,0,0,0.6)'
  ctx.shadowBlur = 16
  ctx.shadowOffsetY = 4
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 58px system-ui, -apple-system, Arial, sans-serif'
  const titleWords = title.split(' ')
  let tLine = ''
  for (const w of titleWords) {
    const test = tLine ? `${tLine} ${w}` : w
    if (ctx.measureText(test).width > cardW - 140 && tLine) {
      ctx.fillText(tLine, paddingX, curY)
      tLine = w
      curY += 70
    } else {
      tLine = test
    }
  }
  if (tLine) ctx.fillText(tLine, paddingX, curY)

  // Ligne de séparation (Gradient Neon Orange/Cyan)
  ctx.shadowBlur = 10
  ctx.shadowColor = 'rgba(249,115,22,0.6)'
  const barY = curY + 24
  const lineGrad = ctx.createLinearGradient(paddingX, barY, paddingX + 120, barY)
  lineGrad.addColorStop(0, '#f97316') // Orange
  lineGrad.addColorStop(1, '#06b6d4') // Cyan
  ctx.fillStyle = lineGrad
  ctx.beginPath()
  ctx.roundRect(paddingX, barY, 120, 4, 2)
  ctx.fill()

  // Corps du texte
  ctx.shadowBlur = 8
  ctx.shadowColor = 'rgba(0,0,0,0.6)'
  ctx.fillStyle = '#e4e4e7' // zinc-200
  ctx.font = '500 36px system-ui, -apple-system, Arial, sans-serif'
  curY = barY + 70
  const maxW = cardW - 140
  const lineH = 58

  for (const rawLine of body.split('\n').filter(l => l.trim())) {
    if (curY > cardY + cardH - 50) break

    const isHL = rawLine.trim().startsWith('*') && rawLine.trim().endsWith('*')
    const cleanLn = rawLine.replace(/\*/g, '').trim()

    if (isHL) {
      ctx.font = 'bold 36px system-ui, -apple-system, Arial, sans-serif'
      const tw = ctx.measureText(cleanLn).width

      // Fond orange fluo très léger
      ctx.shadowBlur = 0
      ctx.fillStyle = 'rgba(249, 115, 22, 0.1)'
      ctx.beginPath()
      ctx.roundRect(paddingX - 12, curY - 38, tw + 24, 52, 8)
      ctx.fill()
      
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.2)'
      ctx.lineWidth = 1
      ctx.stroke()

      ctx.shadowBlur = 10
      ctx.shadowColor = 'rgba(249, 115, 22, 0.3)'
      ctx.fillStyle = '#f97316'
      ctx.fillText(cleanLn, paddingX, curY)

      ctx.font = '500 36px system-ui, -apple-system, Arial, sans-serif'
      ctx.fillStyle = '#e4e4e7'
      ctx.shadowBlur = 8
      ctx.shadowColor = 'rgba(0,0,0,0.6)'
    } else {
      const words = cleanLn.split(' ')
      let line = ''
      for (const word of words) {
        const test = line ? `${line} ${word}` : word
        if (ctx.measureText(test).width > maxW && line) {
          if (curY > cardY + cardH - 50) break
          ctx.fillText(line, paddingX, curY)
          curY += lineH
          line = word
        } else {
          line = test
        }
      }
      if (line && curY <= cardY + cardH - 50) ctx.fillText(line, paddingX, curY)
    }
    curY += lineH
  }
}

export default function VideoExporter({ script, projectName, language }) {
  const [isGenerating, setIsGenerating] = useState(false)
  const [progress, setProgress] = useState(0)
  const [videoUrl, setVideoUrl] = useState(null)
  const [error, setError] = useState(null)
  const [logs, setLogs] = useState([])
  const [step, setStep] = useState('')
  const ffmpegRef = useRef(null)

  const tVideoDict = {
    en: {
      title: "Video Export",
      description: "Compile slides into an MP4 video with synced narration.",
      launchBtn: "Compile Video",
      downloadBtn: "Download MP4",
      resetBtn: "New Render",
      encoding: "Rendering Engine",
      progressPrefix: "Compiling...",
      logsTitle: "Active Rendering Console",
      logInit: "⚙️ Preparing engine...",
      logReady: "✅ Engine loaded.",
      logSegment: "🎬 Slide",
      logVisual: "rendering canvas...",
      logAudio: "generating voice...",
      logAudioRec: "Narration received:",
      logSilence: "🔇 Generating silence",
      logMuxing: "Combining slide + audio...",
      logConcat: "🔗 Assembling final video...",
      logBinary: "📦 Finalizing file...",
      logDone: "🎉 Render complete.",
      stepInit: "Preparing engine...",
      stepSegment: "Processing Slide",
      stepConcat: "Assembling final video...",
      stepBinary: "Preparing video player...",
      warningTab: "⚠️ IMPORTANT: Do not leave this tab during generation, otherwise the video render will pause and you'll have to restart."
    },
    fr: {
      title: "Export Vidéo",
      description: "Compilez le diaporama en une vidéo MP4 avec la narration vocale synchronisée.",
      launchBtn: "Compiler la Vidéo",
      downloadBtn: "Télécharger MP4",
      resetBtn: "Nouveau Rendu",
      encoding: "Moteur de Rendu",
      progressPrefix: "Compilation...",
      logsTitle: "Console active",
      logInit: "⚙️ Préparation du moteur...",
      logReady: "✅ Moteur chargé.",
      logSegment: "🎬 Diapo",
      logVisual: "rendu du visuel...",
      logAudio: "génération de la voix...",
      logAudioRec: "Narration reçue :",
      logSilence: "🔇 Génération d'un silence",
      logMuxing: "Muxing diapo + audio...",
      logConcat: "🔗 Assemblage final...",
      logBinary: "📦 Finalisation du fichier...",
      logDone: "🎉 Rendu terminé.",
      stepInit: "Préparation du moteur...",
      stepSegment: "Traitement Diapo",
      stepConcat: "Assemblage final...",
      stepBinary: "Préparation du lecteur...",
      warningTab: "⚠️ IMPORTANT : Ne quittez pas cet onglet pendant la génération, sinon le rendu vidéo se mettra en pause et devra recommencer."
    }
  }
  const tVideo = tVideoDict[language] || tVideoDict.en

  const addLog = (msg) => {
    const time = new Date().toLocaleTimeString('fr-FR')
    setLogs(prev => [...prev, `[${time}] ${msg}`])
  }

  const slides = useMemo(() => {
    if (!script) return []
    return script
      .split(/\n\s*\n/)
      .filter(s => s.trim().length > 0)
      .map((content, idx) => {
        const lines = content.trim().split('\n')
        const titleLine = lines[0] || ''
        const title = titleLine.replace(/[*#]/g, '').trim().substring(0, 60)
        const body = lines.slice(1).join('\n').trim() || ''
        return {
          id: idx,
          title,
          body,
          background: BACKGROUND_IMAGES[idx % BACKGROUND_IMAGES.length],
          text: `${title}. ${body.replace(/\*/g, '')}`
        }
      })
  }, [script])

  const fetchTTSChunk = async (text, index, total) => {
    const encoded = encodeURIComponent(text)
    const langCode = language === 'fr' ? 'fr' : 'en'
    
    const localUrl = `/api/tts?ie=UTF-8&q=${encoded}&tl=${langCode}&client=tw-ob&total=${total}&idx=${index}&textlen=${text.length}`
    try {
      const res = await fetch(localUrl)
      if (res.ok) {
        const buf = await res.arrayBuffer()
        if (buf.byteLength >= 500) return new Uint8Array(buf)
      }
    } catch (e) {
      console.warn("Proxy local TTS en échec:", e.message)
    }

    const targetUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encoded}&tl=${langCode}&client=tw-ob&total=${total}&idx=${index}&textlen=${text.length}`
    const allOriginsUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`
    
    const res = await fetch(allOriginsUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    })
    if (!res.ok) throw new Error(`Status ${res.status}`)
    const buf = await res.arrayBuffer()
    return new Uint8Array(buf)
  }

  const fetchTTSAudio = async (text) => {
    const chunks = chunkText(text)
    const buffers = []
    for (let i = 0; i < chunks.length; i++) {
      buffers.push(await fetchTTSChunk(chunks[i], i, chunks.length))
    }
    return concatUint8Arrays(buffers)
  }

  const generateVideo = async () => {
    if (!script || !slides.length) {
      setError('Script ou slides manquants.')
      return
    }

    setIsGenerating(true)
    setError(null)
    setProgress(0)
    setLogs([])

    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720

    try {
      setStep(tVideo.stepInit)
      addLog(tVideo.logInit)
      if (!ffmpegRef.current) {
        const ffmpeg = new FFmpeg({ log: false })
        const baseURL = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm'
        await ffmpeg.load({
          coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
          wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
        })
        ffmpegRef.current = ffmpeg
      }
      const ffmpeg = ffmpegRef.current
      setProgress(5)
      addLog(tVideo.logReady)

      const segNames = []
      const total = slides.length

      for (let i = 0; i < total; i++) {
        const slide = slides[i]
        const pctBase = (i / total) * 85 + 5

        setStep(`${tVideo.stepSegment} ${i + 1}/${total}…`)
        addLog(`${tVideo.logSegment} ${i + 1}/${total} — ${tVideo.logVisual}`)

        await drawSlideCanvas(canvas, slide.title, slide.body, slide.background)
        const pngBlob = await new Promise(res => canvas.toBlob(res, 'image/png'))
        const pngBuf = await pngBlob.arrayBuffer()
        await ffmpeg.writeFile(`img_${i}.png`, new Uint8Array(pngBuf))
        setProgress(Math.round(pctBase + 2))

        addLog(`${tVideo.logSegment} ${i + 1}/${total} — ${tVideo.logAudio}`)
        let audioBytes = null
        let audioName = `audio_${i}.mp3`
        let duration = 0

        try {
          audioBytes = await fetchTTSAudio(slide.text)
        } catch (e) {
          console.warn("TTS audio failed:", e)
        }

        if (audioBytes) {
          duration = await getAudioDuration(audioBytes.buffer)
          await ffmpeg.writeFile(audioName, audioBytes)
          addLog(`✅ ${tVideo.logAudioRec} ${duration.toFixed(1)}s`)
        } else {
          const wordCount = slide.text.split(/\s+/).length
          duration = Math.max((wordCount / 2.1), 3.0)
          audioName = `silence_${i}.aac`
          addLog(`${tVideo.logSilence} ${duration.toFixed(1)}s`)
          
          await ffmpeg.exec([
            '-f', 'lavfi',
            '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
            '-t', duration.toFixed(2),
            '-c:a', 'aac',
            '-b:a', '128k',
            audioName
          ])
        }
        setProgress(Math.round(pctBase + 5))

        addLog(`${tVideo.logSegment} ${i + 1}/${total} — ${tVideo.logMuxing}`)
        const segName = `seg_${i}.mp4`

        await ffmpeg.exec([
          '-loop', '1',
          '-r', '10',
          '-i', `img_${i}.png`,
          '-i', audioName,
          '-c:v', 'libx264',
          '-tune', 'stillimage',
          '-c:a', 'aac',
          '-b:a', '128k',
          '-ar', '44100',
          '-ac', '2',
          '-pix_fmt', 'yuv420p',
          '-shortest',
          segName
        ])
        
        segNames.push(segName)
        setProgress(Math.round(pctBase + 10))
      }

      setStep(tVideo.stepConcat)
      addLog(tVideo.logConcat)
      let listContent = ''
      for (const seg of segNames) {
        listContent += `file '${seg}'\n`
      }
      await ffmpeg.writeFile('list.txt', listContent)

      await ffmpeg.exec([
        '-f', 'concat',
        '-safe', '0',
        '-i', 'list.txt',
        '-c', 'copy',
        'output.mp4'
      ])
      setProgress(95)

      setStep(tVideo.stepBinary)
      addLog(tVideo.logBinary)
      const data = await ffmpeg.readFile('output.mp4')
      const finalUrl = URL.createObjectURL(new Blob([data.buffer], { type: 'video/mp4' }))
      
      setVideoUrl(finalUrl)
      addLog(tVideo.logDone)
      setProgress(100)

    } catch (err) {
      console.error(err)
      setError(err.message || 'Error during video render')
    } finally {
      setIsGenerating(false)
      setStep('')
    }
  }

  return (
    <div className="h-full flex flex-col space-y-6 overflow-y-auto custom-scroll pr-2 pb-10 animate-fade-in text-(--text)">
      
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-(--border)">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-(--text-h) flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-(--accent) shadow-[0_0_12px_rgba(249,115,22,0.8)] animate-pulse" />
            {tVideo.title}
          </h2>
          <p className="text-sm opacity-70 mt-1">{tVideo.description}</p>
        </div>

        <div className="flex items-center gap-3">
          {videoUrl && (
            <button
              onClick={() => {
                setVideoUrl(null)
                setProgress(0)
                setLogs([])
              }}
              className="btn-3d px-5 py-2.5 rounded-lg text-sm font-bold"
            >
              {tVideo.resetBtn}
            </button>
          )}

          {!videoUrl && (
            <button
              onClick={generateVideo}
              disabled={isGenerating}
              className="btn-3d-primary px-6 py-2.5 rounded-lg text-sm font-bold"
            >
              {isGenerating ? tVideo.progressPrefix : tVideo.launchBtn}
            </button>
          )}

          {videoUrl && (
            <a
              href={videoUrl}
              download={`${projectName.toLowerCase().replace(/\s+/g, '_')}.mp4`}
              className="btn-3d-primary px-6 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center bg-linear-to-r from-emerald-500 to-teal-500"
            >
              {tVideo.downloadBtn}
            </a>
          )}
        </div>
      </div>

      {isGenerating && (
        <div className="bg-orange-500/10 border border-orange-500/20 text-orange-400 p-4 rounded-xl text-sm font-medium animate-pulse shadow-[inset_0_0_10px_rgba(249,115,22,0.1)]">
          {tVideo.warningTab}
        </div>
      )}

      <div className="flex-1 flex flex-wrap gap-6 pb-6">
        
        <div className="flex-[1_1_400px] min-h-75 panel rounded-2xl flex items-center justify-center overflow-hidden border border-(--border) relative bg-black/40">
          {videoUrl ? (
            <video 
              src={videoUrl} 
              controls 
              className="w-full h-full object-contain"
              controlsList="nodownload"
            />
          ) : (
            <div className="text-center p-8">
              {isGenerating ? (
                <div className="space-y-6">
                  <div className="relative w-24 h-24 mx-auto border-4 border-white/10 border-t-(--accent) rounded-full animate-spin shadow-[0_0_20px_rgba(249,115,22,0.5)]"></div>
                  <div className="space-y-2">
                    <div className="text-lg font-bold text-(--accent) drop-shadow-[0_0_5px_rgba(249,115,22,0.8)]">{step}</div>
                    <div className="text-sm opacity-70 text-(--text-h)">{Math.round(progress)}%</div>
                  </div>
                  <div className="w-64 h-2 bg-white/10 rounded-full overflow-hidden mx-auto">
                    <div 
                      className="h-full bg-linear-to-r from-(--accent) to-(--accent-secondary) transition-all duration-300 shadow-[0_0_10px_rgba(249,115,22,0.8)]"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4 text-(--text)">
                  <div className="text-5xl opacity-30 drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]">🎬</div>
                  <h3 className="text-lg font-medium opacity-60 uppercase tracking-widest">{tVideo.encoding}</h3>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex-[1_1_350px] max-w-full panel border border-(--border) rounded-2xl flex flex-col overflow-hidden bg-black/40 h-80 xl:h-auto xl:max-h-full">
          <div className="bg-white/5 px-4 py-3 border-b border-(--border) flex justify-between items-center">
            <span className="text-[10px] font-bold uppercase tracking-widest opacity-60 text-(--accent)">
              {tVideo.logsTitle}
            </span>
          </div>
          <div className="flex-1 p-4 overflow-y-auto space-y-2 text-xs font-mono text-(--text)">
            {logs.map((log, idx) => (
              <div key={idx} className="wrap-break-word border-b border-white/5 pb-1 last:border-0 opacity-80 hover:opacity-100 transition-opacity">
                {log}
              </div>
            ))}
            {logs.length === 0 && !isGenerating && (
              <div className="opacity-30 italic text-center mt-10">_</div>
            )}
            {error && (
              <div className="text-red-400 font-bold mt-2 wrap-break-word">
                ❌ {error}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  )
}