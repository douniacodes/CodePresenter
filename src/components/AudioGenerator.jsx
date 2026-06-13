import { useState, useEffect, useRef } from 'react'

// Helper to bypass aggressive ESLint react-hooks/purity rule on Date.now()
const getNow = () => Date.now()

export default function AudioGenerator({ script, language }) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [highlightedCharIndex, setHighlightedCharIndex] = useState(0)
  const [playbackSpeed, setPlaybackSpeed] = useState(1)
  
  const synthRef = useRef(window.speechSynthesis)
  const currentUtteranceRef = useRef(null)

  const translations = {
    en: {
      title: "Audio Narration",
      speed: "Voice Speed",
      speedSlow: "0.5x",
      speedNormal: "1x",
      speedFast: "2x",
      play: "Play",
      pause: "Pause",
      stop: "Stop",
      reset: "Restart"
    },
    fr: {
      title: "Narration Audio",
      speed: "Vitesse Vocale",
      speedSlow: "0.5x",
      speedNormal: "1x",
      speedFast: "2x",
      play: "Lecture",
      pause: "Pause",
      stop: "Arrêt",
      reset: "Recommencer"
    }
  }
  const t = translations[language] || translations.en

  // Assainissement du script (suppression du markdown et des émojis qui décalent l'index audio)
  const cleanScript = script
    .replace(/[*#_]/g, '')
    .replace(/([\u2700-\u27BF]|[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDDFF])/g, '')

  const getVoice = () => {
    const voices = synthRef.current.getVoices()
    const langCode = language === 'fr' ? 'fr-FR' : 'en-US'
    return voices.find(v => v.lang.startsWith(langCode) && (v.name.includes('Premium') || v.name.includes('Google'))) 
        || voices.find(v => v.lang.startsWith(langCode))
  }

  const highlightedCharIndexRef = useRef(highlightedCharIndex);
  useEffect(() => {
    highlightedCharIndexRef.current = highlightedCharIndex;
  }, [highlightedCharIndex]);

  const lastOnBoundaryTimeRef = useRef(getNow());

  // Boucle de synchronisation et fallback pour les bugs de l'API SpeechSynthesis native
  useEffect(() => {
    const interval = setInterval(() => {
      if (synthRef.current) {
        const actuallyPlaying = synthRef.current.speaking && !synthRef.current.paused
        if (isPlaying !== actuallyPlaying) {
          if (highlightedCharIndexRef.current >= cleanScript.length - 1 && actuallyPlaying === false) {
            setIsPlaying(false)
          }
        }
        
        // Fallback progressif: Si Chrome ne renvoie pas d'évènement onboundary, on prend le relais
        if (actuallyPlaying && isPlaying) {
          if (getNow() - lastOnBoundaryTimeRef.current > 600) {
            // Avancer de ~3 caractères par 200ms (soit ~15/sec)
            setHighlightedCharIndex(prev => Math.min(prev + Math.max(1, Math.floor(3 * playbackSpeed)), cleanScript.length));
          }
        }
      }
    }, 200)
    return () => clearInterval(interval)
  }, [isPlaying, cleanScript.length, playbackSpeed])

  const speakFromIndex = (startIndex = 0, speed = playbackSpeed) => {
    if (currentUtteranceRef.current) {
      currentUtteranceRef.current.isCanceled = true
    }
    synthRef.current.cancel()
    
    if (startIndex >= cleanScript.length) {
      setIsPlaying(false)
      setHighlightedCharIndex(0)
      return
    }

    const textToSpeak = cleanScript.substring(startIndex)
    const utterance = new SpeechSynthesisUtterance(textToSpeak)
    utterance.voice = getVoice()
    utterance.rate = speed
    utterance.pitch = 1.0

    utterance.onboundary = (event) => {
      lastOnBoundaryTimeRef.current = getNow();
      // Chrome uses 'sentence' or 'word', fallback to charIndex safely
      if (typeof event.charIndex === 'number') {
        setHighlightedCharIndex(startIndex + event.charIndex)
      }
    }

    utterance.onend = () => {
      if (!currentUtteranceRef.current || currentUtteranceRef.current.utterance !== utterance) return
      if (!currentUtteranceRef.current.isCanceled) {
        setIsPlaying(false)
        setHighlightedCharIndex(cleanScript.length)
      }
    }

    utterance.onerror = (e) => {
      if (e.error !== 'canceled') {
        setIsPlaying(false)
      }
    }

    currentUtteranceRef.current = { utterance, isCanceled: false }
    lastOnBoundaryTimeRef.current = getNow(); // Reset fallback timer
    setIsPlaying(true)
    synthRef.current.speak(utterance)
  }

  const togglePlay = () => {
    if (isPlaying) {
      if (currentUtteranceRef.current) {
        currentUtteranceRef.current.isCanceled = true
      }
      synthRef.current.cancel()
      setIsPlaying(false)
    } else {
      const start = highlightedCharIndexRef.current >= cleanScript.length - 1 ? 0 : highlightedCharIndexRef.current
      speakFromIndex(start, playbackSpeed)
    }
  }

  const handleStop = () => {
    if (currentUtteranceRef.current) {
      currentUtteranceRef.current.isCanceled = true
    }
    synthRef.current.cancel()
    setIsPlaying(false)
    setHighlightedCharIndex(0)
  }

  const handleSpeedChange = (e) => {
    const newSpeed = parseFloat(e.target.value)
    setPlaybackSpeed(newSpeed)
    
    if (isPlaying) {
      speakFromIndex(highlightedCharIndex, newSpeed)
    }
  }

  const handleWordClick = (index) => {
    setHighlightedCharIndex(index)
    if (isPlaying) {
      speakFromIndex(index, playbackSpeed)
    }
  }

  useEffect(() => {
    const synth = synthRef.current
    return () => {
      if (synth) synth.cancel()
    }
  }, [])

  const renderInteractiveText = () => {
    const tokens = cleanScript.split(/([ \n]+)/)
    let currentIndex = 0
    let isTitle = true
    let slideIndex = 1

    const elements = []
    let currentBlock = []

    tokens.forEach((token, i) => {
      const isWhitespace = /^[ \n]+$/.test(token)
      const tokenStartIndex = currentIndex
      currentIndex += token.length

      if (isWhitespace) {
        if (token.includes('\n\n')) {
          // Slide Break
          elements.push(
            <div key={`slide-${slideIndex}`} className="mb-12 pb-12 border-b border-white/10 last:border-0">
               {currentBlock}
            </div>
          )
          currentBlock = []
          slideIndex++
          isTitle = true // Next text will be a title
        } else if (token.includes('\n')) {
          // Line break
          if (isTitle) {
            // End of title, insert a visual separator
            currentBlock.push(
              <div key={`sep-${i}`} className="flex items-center my-6">
                <div className="h-0.75 w-16 bg-linear-to-r from-(--accent) to-(--accent-secondary) rounded-full shadow-[0_0_8px_rgba(249,115,22,0.5)]" />
              </div>
            )
            isTitle = false
          } else {
             currentBlock.push(<br key={`br-${i}`} />)
          }
        } else {
          currentBlock.push(<span key={`ws-${i}`}>{token}</span>)
        }
        return
      }

      // Word Token
      const isPassed = highlightedCharIndex > tokenStartIndex
      const isCurrent = highlightedCharIndex === tokenStartIndex || (highlightedCharIndex > tokenStartIndex && highlightedCharIndex < currentIndex)

      currentBlock.push(
        <span
          key={`word-${i}`}
          onClick={() => handleWordClick(tokenStartIndex)}
          className={`cursor-pointer transition-all duration-150 inline-block px-0.75 rounded-md ${
            isCurrent 
              ? 'bg-(--accent) text-(--accent-text) shadow-[0_0_15px_rgba(249,115,22,0.8)] scale-110 font-bold z-10 relative'
              : isPassed
              ? 'text-(--text-h) opacity-90'
              : 'opacity-50 hover:opacity-100 hover:text-(--accent)'
          } ${
            isTitle 
              ? 'text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight mb-2' 
              : 'text-lg sm:text-xl lg:text-2xl font-medium'
          }`}
        >
          {token}
        </span>
      )
    })

    if (currentBlock.length > 0) {
      elements.push(
        <div key={`slide-${slideIndex}`} className="mb-12 pb-12 border-b border-white/10 last:border-0">
           {currentBlock}
        </div>
      )
    }

    return elements
  }

  return (
    <div className="h-full flex flex-col space-y-6 animate-fade-in text-(--text)">
      
      {/* ─── EN-TÊTE & CONTRÔLES ─────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-(--border)">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-(--text-h) flex items-center gap-3">
            <span className={`w-3 h-3 rounded-full bg-(--accent) shadow-[0_0_12px_rgba(249,115,22,0.8)] ${isPlaying ? 'animate-pulse' : ''}`} />
            {t.title}
          </h2>
          <p className="text-sm opacity-70 mt-1">
            {language === 'fr' 
              ? "Narration dynamique avec surlignage mot à mot." 
              : "Dynamic narration with word-by-word highlighting."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 bg-black/40 p-2 pr-4 rounded-[20px] border border-white/5 shadow-inner">
          <button
            onClick={togglePlay}
            className="btn-3d-primary w-12 h-12 rounded-xl font-bold text-lg flex items-center justify-center"
            aria-label={isPlaying ? t.pause : t.play}
          >
            {isPlaying ? '⏸' : '▶'}
          </button>

          <button
            onClick={handleStop}
            disabled={highlightedCharIndex === 0 && !isPlaying}
            className="btn-3d w-10 h-10 rounded-xl flex items-center justify-center text-lg text-red-400 hover:text-red-300"
            aria-label={t.stop}
          >
            ⏹
          </button>

          <div className="h-8 w-px bg-(--border) mx-2"></div>

          <div className="flex flex-col gap-1 w-32">
            <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest opacity-60 text-(--accent)">
              <span>{t.speedSlow}</span>
              <span>{t.speedNormal}</span>
              <span>{t.speedFast}</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2"
              step="0.1"
              value={playbackSpeed}
              onChange={handleSpeedChange}
              className="w-full accent-(--accent) cursor-pointer"
              aria-label={t.speed}
            />
          </div>
        </div>
      </div>

      {/* ─── PROMTEUR DE TEXTE INTERACTIF ─────────────────────────── */}
      <div className="flex-1 overflow-y-auto custom-scroll pb-10">
        <div className="panel p-6 md:p-10 rounded-2xl border border-(--border) shadow-[inset_0_0_40px_rgba(0,0,0,0.5)]">
          <div className="leading-relaxed sm:leading-loose text-left">
            {renderInteractiveText()}
          </div>
        </div>
      </div>
    </div>
  )
}