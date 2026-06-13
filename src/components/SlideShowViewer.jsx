import { useState, useMemo, useRef, useCallback, useEffect } from 'react'
import domtoimage from 'dom-to-image'
import { jsPDF } from 'jspdf'

const BACKGROUND_IMAGES = Object.values(
  import.meta.glob('../assets/tech_img*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' })
)

export default function SlideShowViewer({ script, projectName, language }) {
  const [currentSlide, setCurrentSlide] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const slideRef = useRef(null)

  const tSlideDict = {
    en: {
      back: "◀ PREV",
      next: "NEXT ▶",
      windowMode: "WINDOW MODE",
      fullScreen: "FULL SCREEN",
      exporting: "EXPORTING...",
      exportBtn: "EXPORT PDF",
      viewer: "VIEWER",
      slide: "SLIDE",
      total: "/",
      helpText: "Use Left / Right arrow keys or click slide boundaries to navigate."
    },
    fr: {
      back: "◀ PRÉC",
      next: "SUIVANT ▶",
      windowMode: "FENÊTRÉ",
      fullScreen: "PLEIN ÉCRAN",
      exporting: "EXPORTATION...",
      exportBtn: "EXPORTER PDF",
      viewer: "VISIONNEUSE",
      slide: "DIAPO",
      total: "/",
    }
  }
  const tSlide = tSlideDict[language] || tSlideDict.en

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
        return { id: idx, title, body, background: BACKGROUND_IMAGES[idx % BACKGROUND_IMAGES.length] }
      })
  }, [script])

  const nextSlide = useCallback(() => {
    setCurrentSlide(prev => Math.min(prev + 1, slides.length - 1))
  }, [slides.length])

  const prevSlide = useCallback(() => {
    setCurrentSlide(prev => Math.max(prev - 1, 0))
  }, [])

  const toggleFullscreen = useCallback(async () => {
    if (!slideRef.current) return
    try {
      if (!document.fullscreenElement) {
        await slideRef.current.requestFullscreen()
        setIsFullscreen(true)
      } else {
        await document.exitFullscreen()
        setIsFullscreen(false)
      }
    } catch (err) { console.error(err) }
  }, [])

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'ArrowLeft') prevSlide()
      if (e.key === 'ArrowRight') nextSlide()
      if (e.key === 'f' || e.key === 'F') toggleFullscreen()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [prevSlide, nextSlide, toggleFullscreen])

  const convertImgToBase64 = useCallback((url) => {
    return new Promise((resolve) => {
      const img = new Image()
      img.src = url
      img.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.onerror = () => resolve(url)
    })
  }, [])

  const captureSlideClean = useCallback(async (slideElement) => {
    slideElement.classList.add('is-exporting')
    
    const bgContainer = slideElement.querySelector('.slide-bg')
    let originalBg = ""
    
    if (bgContainer && bgContainer.style.backgroundImage) {
      originalBg = bgContainer.style.backgroundImage
      const rawUrl = originalBg.replace(/^url\(['"]?/, '').replace(/['"]?\)$/, '')
      if (rawUrl && !rawUrl.startsWith('data:')) {
        const base64Bg = await convertImgToBase64(rawUrl)
        bgContainer.style.backgroundImage = `url('${base64Bg}')`
      }
    }

    try {
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
      
      const dataUrl = await domtoimage.toPng(slideElement, {
        quality: 1,
        bgcolor: '#0a0a0f',
        width: slideElement.clientWidth,
        height: slideElement.clientHeight
      })
      
      if (bgContainer && originalBg) bgContainer.style.backgroundImage = originalBg
      return dataUrl
    } catch (error) {
      console.error(error)
      if (bgContainer && originalBg) bgContainer.style.backgroundImage = originalBg
      return null
    } finally {
      slideElement.classList.remove('is-exporting')
    }
  }, [convertImgToBase64])

  const exportAllToPDF = useCallback(async () => {
    if (!slideRef.current || isExporting) return
    setIsExporting(true)
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
    
    for (let i = 0; i < slides.length; i++) {
      setCurrentSlide(i)
      await new Promise(r => setTimeout(r, 600)) 
      
      const imgData = await captureSlideClean(slideRef.current)
      if (!imgData) continue
      if (i > 0) pdf.addPage()
      pdf.addImage(imgData, 'PNG', 0, 0, 297, 210, undefined, 'FAST')
    }
    pdf.save(`${projectName.toLowerCase().replace(/\s+/g, '_')}_presentation.pdf`)
    setIsExporting(false)
  }, [slides, projectName, isExporting, captureSlideClean])

  if (slides.length === 0) return null
  const slide = slides[currentSlide]
  const progress = ((currentSlide + 1) / slides.length) * 100

  return (
    <div className="w-full h-full flex flex-col gap-6 overflow-auto custom-scroll pb-10 animate-fade-in text-(--text)">
      
      <style>{`
        .is-exporting .hide-on-export { display: none !important; }
        .is-exporting { border-radius: 0px !important; border: none !important; }
        .slide-container { container-type: inline-size; }
        .slide-text-box h2 { font-size: max(26px, 5.5cqw); text-shadow: 0 4px 16px rgba(0,0,0,0.6); }
        .slide-text-box p { font-size: max(15px, 2.3cqw); text-shadow: 0 2px 8px rgba(0,0,0,0.6); }
        .fit-slide { width: max(100%, 600px); height: auto; aspect-ratio: 16/9; margin: 0 auto; }
      `}</style>

      {/* TOP BAR */}
      <div className="flex flex-wrap justify-between items-center panel rounded-xl p-3 md:p-4 gap-3 shrink-0 z-20 shadow-lg">
        <h2 className="text-sm font-bold text-(--text-h) truncate flex items-center gap-3">
          <span className="uppercase tracking-widest opacity-60 text-(--accent)">{tSlide.viewer}</span> 
          <span className="opacity-40">/</span> 
          <span className="truncate">{projectName}</span>
        </h2>
        <button
          onClick={exportAllToPDF}
          disabled={isExporting}
          className="btn-3d-primary font-bold text-xs px-5 py-2.5 rounded-lg uppercase tracking-widest"
        >
          {isExporting ? tSlide.exporting : tSlide.exportBtn}
        </button>
      </div>

      {/* THE DIAPORAMA SLIDE VIEWPORT */}
      <div className="w-full min-w-fit flex items-center relative z-10 p-2">
        <div
          ref={slideRef}
          onDoubleClick={toggleFullscreen}
          className="slide-container fit-slide shrink-0 relative bg-[#0a0a0f] flex flex-col justify-between overflow-hidden rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] cursor-pointer ring-1 ring-white/10"
          role="region"
        >
          {/* Background image with overlay */}
          <div
            className="slide-bg absolute inset-0 bg-cover bg-center transition-all duration-500"
            style={{ 
              backgroundImage: `url('${slide.background}')`, 
              filter: 'brightness(0.7) saturate(1.2)' 
            }}
            aria-hidden="true"
          />
          <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-black/40 z-0" aria-hidden="true" />

          {/* TEXT CONTENT */}
          <div className="p-4 sm:p-6 md:p-8 flex flex-col justify-center flex-1 min-h-0 relative z-10 overflow-y-auto custom-scroll">
            <div className="slide-text-box glass-slide-card rounded-2xl w-[88%] max-w-[90%] mx-auto p-[5cqw] space-y-[3cqw] flex flex-col max-h-full">
              <h2 className="font-extrabold text-white tracking-tight leading-tight font-sans text-left shrink-0">
                {slide.title}
              </h2>
              
              <div className="h-0.75 w-[8cqw] bg-linear-to-r from-(--accent) to-(--accent-secondary) rounded-full shadow-[0_0_10px_rgba(249,115,22,0.6)] shrink-0" aria-hidden="true" />

              <div className="text-zinc-200 font-sans font-medium leading-relaxed whitespace-pre-wrap tracking-wide text-left overflow-y-auto custom-scroll pr-2 flex-1 min-h-0">
                {slide.body.split('\n').map((line, i) => (
                  <p key={i} className="mb-2">
                    {line.startsWith('*') && line.endsWith('*') ? (
                      <span className="text-(--accent) font-bold bg-orange-500/10 px-2 py-1 rounded-md border border-orange-500/20 not-italic inline-block shadow-[inset_0_0_10px_rgba(249,115,22,0.1)]">
                        {line.slice(1, -1)}
                      </span>
                    ) : line}
                  </p>
                ))}
              </div>
            </div>
          </div>

          {/* SLIDE CONTROL BAR */}
          <div className="hide-on-export relative z-20 w-full bg-black/60 backdrop-blur-xl border-t border-white/10 px-6 py-4 flex items-center justify-between text-[10px] font-bold tracking-widest uppercase select-none text-white/60">
            <div className="flex items-center gap-2">
              <span className="text-(--accent)">{tSlide.slide}</span>
              <span className="text-white bg-white/10 px-2 py-1 rounded">{currentSlide + 1}</span> 
              <span className="opacity-40">{tSlide.total}</span> 
              <span className="opacity-60">{slides.length}</span>
            </div>

            <div className="flex gap-2">
              <button
                onClick={(e) => { e.stopPropagation(); prevSlide(); }}
                disabled={currentSlide === 0}
                className="btn-3d px-4 py-2 rounded-md font-bold flex items-center justify-center text-xs"
              >
                {tSlide.back}
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); nextSlide(); }}
                disabled={currentSlide >= slides.length - 1}
                className="btn-3d px-4 py-2 rounded-md font-bold flex items-center justify-center text-xs"
              >
                {tSlide.next}
              </button>
            </div>

            <button
              onClick={(e) => { e.stopPropagation(); toggleFullscreen(); }}
              className="btn-3d px-3 py-2 rounded-md text-xs font-bold"
            >
              {isFullscreen ? tSlide.windowMode : tSlide.fullScreen}
            </button>

            {/* Slide progress bar (Neon) */}
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-black/50" aria-hidden="true">
              <div 
                className="h-full bg-linear-to-r from-(--accent) to-(--accent-secondary) transition-all duration-300 shadow-[0_0_10px_rgba(249,115,22,0.8)]" 
                style={{ width: `${progress}%` }} 
              />
            </div>
          </div>
        </div>
      </div>

      {/* THUMBNAILS CAROUSEL */}
      <div className="panel p-3 rounded-xl w-full shrink-0 border border-(--border) overflow-hidden z-20 shadow-lg mt-auto mb-4">
        <div className="flex gap-3 overflow-x-auto pb-1 custom-scroll items-center px-1">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              onClick={() => !isExporting && setCurrentSlide(idx)}
              disabled={isExporting}
              className={`relative shrink-0 w-24 aspect-video rounded-lg overflow-hidden transition-all duration-300 cursor-pointer border ${
                idx === currentSlide 
                  ? 'border-(--accent) scale-105 opacity-100 shadow-[0_0_15px_rgba(249,115,22,0.5)] z-10' 
                  : 'border-transparent opacity-40 hover:opacity-100 hover:scale-100'
              }`}
            >
              <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('${s.background}')`, filter: 'brightness(0.6)' }} />
              <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                <span className="text-[10px] text-white font-bold bg-black/60 px-1.5 py-0.5 rounded backdrop-blur-sm border border-white/10">
                  {idx + 1}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

    </div>
  )
}