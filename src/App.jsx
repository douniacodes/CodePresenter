import { useState, useEffect } from 'react'
import ScriptGenerator from './components/ScriptGenerator'
import SlideShowViewer from './components/SlideShowViewer'
import AudioGenerator from './components/AudioGenerator'
import VideoExporter from './components/VideoExporter'

const TRANSLATIONS = {
  en: {
    title: "CodePresenter Studio",
    subtitle: "Accessible Presenter",
    activeProject: "Project:",
    workflowSteps: "Steps",
    newProject: "Create a Video Presentation",
    ingestDescription: "Enter a public GitHub URL. The system will analyze, summarize, and compile it into an accessible slide deck, audio narration, and video presentation.",
    steps: {
      slides: "Slide Deck",
      audio: "Narration",
      video: "Video Export"
    },
    properties: "Details",
    closeProject: "Close Project",
    openGithub: "Open in GitHub",
    estimatedTime: "Est. duration:",
    textVolume: "Text volume:",
    slidesCount: "Slides count:",
    a11yBtn: "Accessibility",
    a11yTitle: "Accessibility Settings",
    dyslexiaFont: "Dyslexia-Friendly Font",
    highContrast: "High Contrast Mode",
    textSize: "Text Size",
    normal: "Normal",
    large: "Large",
    extraLarge: "Extra Large",
    contentLang: "Content Language",
    english: "English",
    french: "French",
    translateNote: "Repo text will be translated automatically.",
    primaryLang: "Primary Tech",
    starsCount: "Stars",
    ownerText: "Owner:",
    description: "About",
    stableRender: "CodePresenter Studio • 2026",
    estimatedMin: "min"
  },
  fr: {
    title: "CodePresenter Studio",
    subtitle: "Présentateur Accessible",
    activeProject: "Projet :",
    workflowSteps: "Étapes",
    newProject: "Créer une Présentation",
    ingestDescription: "Saisissez un lien GitHub. Le système va analyser, résumer et compiler le projet en diaporama, narration audio et vidéo.",
    steps: {
      slides: "Diaporama",
      audio: "Narration",
      video: "Export Vidéo"
    },
    properties: "Détails",
    closeProject: "Fermer",
    openGithub: "Ouvrir GitHub",
    estimatedTime: "Durée est. :",
    textVolume: "Volume de texte :",
    slidesCount: "Diapositives :",
    a11yBtn: "Accessibilité",
    a11yTitle: "Options d'Accessibilité",
    dyslexiaFont: "Police Dyslexique",
    highContrast: "Contraste Élevé",
    textSize: "Taille du Texte",
    normal: "Normal",
    large: "Grand",
    extraLarge: "Très Grand",
    contentLang: "Langue du Contenu",
    english: "Anglais",
    french: "Français",
    translateNote: "Le dépôt sera traduit automatiquement.",
    primaryLang: "Tech",
    starsCount: "Étoiles",
    ownerText: "Auteur :",
    description: "À propos",
    stableRender: "CodePresenter Studio • 2026",
    estimatedMin: "min"
  }
}

const AccessibilityIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="16" cy="4" r="1"></circle>
    <path d="m18 19 1-7-6 1"></path>
    <path d="m5 8 3-3 5.5 3-2.36 3.5"></path>
    <path d="M4.24 14.5a5 5 0 0 0 6.88 6"></path>
    <path d="M13.76 17.5a5 5 0 0 0-6.88-6"></path>
  </svg>
)

const PanelIcon = ({ isOpen, left = true }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
    {left ? (
      <line x1="9" y1="3" x2="9" y2="21" opacity={isOpen ? 1 : 0.2}></line>
    ) : (
      <line x1="15" y1="3" x2="15" y2="21" opacity={isOpen ? 1 : 0.2}></line>
    )}
  </svg>
)

const ModernLogo = () => (
  <svg width="28" height="28" viewBox="0 0 100 100" fill="none" className="drop-shadow-[0_0_12px_rgba(6,182,212,0.6)]">
    <rect x="22" y="22" width="40" height="40" rx="14" fill="url(#gradCyanApp)" fillOpacity="0.8" className="backdrop-blur-md" />
    <rect x="38" y="38" width="40" height="40" rx="14" fill="url(#gradOrangeApp)" fillOpacity="0.8" className="backdrop-blur-md" />
    <defs>
      <linearGradient id="gradCyanApp" x1="22" y1="22" x2="62" y2="62">
        <stop offset="0%" stopColor="#06b6d4" />
        <stop offset="100%" stopColor="#3b82f6" />
      </linearGradient>
      <linearGradient id="gradOrangeApp" x1="38" y1="38" x2="78" y2="78">
        <stop offset="0%" stopColor="#f97316" />
        <stop offset="100%" stopColor="#ec4899" />
      </linearGradient>
    </defs>
  </svg>
)

function App() {
  const [status, setStatus] = useState('')
  const [script, setScript] = useState('')
  const [slides, setSlides] = useState([])
  const [projectInfo, setProjectInfo] = useState(null)
  const [currentStep, setCurrentStep] = useState('slides')

  // L'application est par défaut "fermée" sur mobile pour les panneaux latéraux, et "ouverte" sur desktop
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(window.innerWidth > 768)
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(window.innerWidth > 768)

  // A11y State
  const [contentLang, setContentLang] = useState('en')
  const [isA11yOpen, setIsA11yOpen] = useState(false)
  const [highContrast, setHighContrast] = useState(false)
  const [dyslexiaFont, setDyslexiaFont] = useState(false)
  const [textSize, setTextSize] = useState('normal')

  const t = TRANSLATIONS[contentLang]

  useEffect(() => {
    const root = document.documentElement
    root.classList.remove('text-size-large', 'text-size-xl')
    if (textSize === 'large') root.classList.add('text-size-large')
    if (textSize === 'xl') root.classList.add('text-size-xl')
    if (highContrast) root.classList.add('high-contrast')
    else root.classList.remove('high-contrast')
    if (dyslexiaFont) root.classList.add('dyslexia-font')
    else root.classList.remove('dyslexia-font')
  }, [textSize, highContrast, dyslexiaFont])

  // Gérer le resize de l'écran pour fermer les panneaux sur petits écrans automatiquement
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth <= 768) {
        setIsLeftSidebarOpen(false)
        setIsRightSidebarOpen(false)
      } else {
        setIsLeftSidebarOpen(true)
        setIsRightSidebarOpen(true)
      }
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const handleScriptGenerated = (data) => {
    setScript(data.script)
    setProjectInfo({ 
      name: data.projectName, 
      repo: data.repoInfo,
      metadata: data.projectMetadata
    })
    
    const slidesArray = data.script
      .split(/\n\s*\n/)
      .filter(s => s.trim().length > 0)
      .map(content => ({ content: content.trim() }))
    
    setSlides(slidesArray)
    setCurrentStep('slides')
    setStatus('')
  }

  const charCount = script.split('').length
  const duration = Math.max(Math.ceil((script.split(/\s+/).length / 150)), 1)

  return (
    <div className="h-screen w-full flex flex-col overflow-hidden font-sans antialiased text-(--text) selection:bg-(--accent) selection:text-(--accent-text)">
      
      {/* ─── HEADER BAR ──────────────────────────────────────────────────────── */}
      <header className="relative z-40 h-16 w-full panel border-t-0 border-l-0 border-r-0 flex items-center justify-between px-4 md:px-8 shrink-0" role="banner">
        <div className="flex items-center gap-4 md:gap-6">
          <div className="flex items-center gap-3">
            <ModernLogo />
            <span className="text-lg md:text-xl font-bold tracking-tight text-(--text-h) hidden sm:block">{t.title}</span>
          </div>
          
          {projectInfo && (
            <div className="hidden lg:flex items-center gap-2 text-sm border-l border-(--border) pl-6">
              <span className="opacity-60 uppercase tracking-widest text-[10px]">{t.activeProject}</span>
              <span className="font-bold text-(--text-h) truncate max-w-50">{projectInfo.name}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 md:gap-4">
          {/* Panneaux Toggles */}
          {projectInfo && (
            <div className="flex items-center gap-2 md:gap-3 border-r border-(--border) pr-3 md:pr-5">
              <button
                onClick={() => setIsLeftSidebarOpen(!isLeftSidebarOpen)}
                className={`btn-3d p-2 rounded-lg flex items-center justify-center ${isLeftSidebarOpen ? 'text-(--accent)' : 'text-(--text)'}`}
                aria-label="Toggle left sidebar"
              >
                <PanelIcon left={true} isOpen={isLeftSidebarOpen} />
              </button>
              <button
                onClick={() => setIsRightSidebarOpen(!isRightSidebarOpen)}
                className={`btn-3d p-2 rounded-lg flex items-center justify-center ${isRightSidebarOpen ? 'text-(--accent)' : 'text-(--text)'}`}
                aria-label="Toggle right sidebar"
              >
                <PanelIcon left={false} isOpen={isRightSidebarOpen} />
              </button>
            </div>
          )}

          {/* Bouton Accessibilité */}
          <button
            onClick={() => setIsA11yOpen(true)}
            className="btn-3d flex items-center justify-center gap-2 px-3 md:px-4 py-2 rounded-lg text-sm font-bold"
            aria-label={t.a11yBtn}
          >
            <AccessibilityIcon />
            <span className="hidden sm:inline-block">{t.a11yBtn}</span>
          </button>
        </div>
      </header>

      {/* ─── MAIN WORKSPACE AREA ──────────────────────────────────────────────── */}
      <main className="flex-1 w-full flex overflow-hidden relative z-0" role="main">
        
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,var(--tw-gradient-stops))] from-[#1f162a] via-[#0a0a0f] to-[#0a0a0f] opacity-80 pointer-events-none z-[-1]" />

        {!projectInfo ? (
          /* CONFIGURATION INITIALE */
          <div className="flex-1 flex flex-col items-center justify-center p-4 md:p-8 overflow-y-auto custom-scroll">
            <div className="w-full max-w-3xl my-auto pt-8 pb-12 flex flex-col items-center">
              
              <div className="flex flex-col items-center text-center mb-14 w-full">
                <h2 className="text-4xl md:text-5xl lg:text-6xl font-black tracking-tighter bg-linear-to-r from-orange-400 via-orange-500 to-purple-500 bg-clip-text text-transparent pb-3 drop-shadow-lg leading-tight text-balance">
                  {t.newProject}
                </h2>
                <p className="mt-6 text-base md:text-lg lg:text-xl opacity-80 leading-relaxed max-w-2xl text-zinc-300 font-medium text-balance">
                  {t.ingestDescription}
                </p>
              </div>

              <div className="panel w-full max-w-xl rounded-2xl p-6 md:p-10 space-y-8 relative overflow-hidden shadow-2xl">
                <div className="absolute top-0 right-0 w-32 h-32 bg-(--accent) rounded-full blur-[80px] opacity-20 pointer-events-none"></div>

                <div className="space-y-3 relative z-10">
                  <label className="block text-[10px] font-bold tracking-widest uppercase opacity-60 text-(--accent)">
                    {t.contentLang}
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setContentLang('en')}
                      className={`py-2.5 px-4 text-sm font-bold rounded-xl ${
                        contentLang === 'en' ? 'btn-3d-primary' : 'btn-3d'
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentLang('fr')}
                      className={`py-2.5 px-4 text-sm font-bold rounded-xl ${
                        contentLang === 'fr' ? 'btn-3d-primary' : 'btn-3d'
                      }`}
                    >
                      Français
                    </button>
                  </div>
                </div>

                <div className="border-t border-(--border) pt-6 relative z-10">
                  <ScriptGenerator
                    onScriptGenerated={handleScriptGenerated}
                    onStatusUpdate={setStatus}
                    status={status}
                    language={contentLang}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* STUDIO INTERFACE */
          <div className="flex-1 flex overflow-hidden relative">
            
            {/* OVERLAY MOBILE POUR PANNEAUX */}
            {window.innerWidth <= 768 && (isLeftSidebarOpen || isRightSidebarOpen) && (
              <div 
                className="absolute inset-0 bg-black/60 backdrop-blur-sm z-20"
                onClick={() => { setIsLeftSidebarOpen(false); setIsRightSidebarOpen(false); }}
              />
            )}

            {/* 1. SELECTION DES ETAPES (COLONNE GAUCHE) */}
            <nav 
              className={`panel border-t-0 border-b-0 border-l-0 flex flex-col justify-between shrink-0 z-30 transition-all duration-300 overflow-hidden absolute md:relative inset-y-0 left-0 bg-(--bg) md:bg-transparent ${isLeftSidebarOpen ? 'w-64 opacity-100 translate-x-0' : 'w-64 md:w-0 opacity-0 -translate-x-full md:translate-x-0 border-r-0'}`} 
              aria-label="Etape de composition"
            >
              <div className="p-6 space-y-6 w-64 custom-scroll overflow-y-auto">
                <div className="flex justify-between items-center">
                  <div className="text-[10px] font-bold tracking-widest uppercase text-(--accent)">{t.workflowSteps}</div>
                  <button className="md:hidden text-white/50" onClick={() => setIsLeftSidebarOpen(false)}>✕</button>
                </div>
                
                <div className="space-y-3">
                  {[
                    { id: 'slides', label: t.steps.slides, icon: '🖥️' },
                    { id: 'audio', label: t.steps.audio, icon: '🎙️' },
                    { id: 'video', label: t.steps.video, icon: '🎬' }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => {
                        setCurrentStep(tab.id)
                        if (window.innerWidth <= 768) setIsLeftSidebarOpen(false)
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-sm font-bold text-left ${
                        currentStep === tab.id ? 'btn-3d-primary' : 'btn-3d'
                      }`}
                    >
                      <span className="text-base" aria-hidden="true">{tab.icon}</span>
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-6 border-t border-(--border) w-64 bg-black/20">
                <button
                  onClick={() => {
                    setScript('')
                    setSlides([])
                    setProjectInfo(null)
                    setCurrentStep('slides')
                  }}
                  className="btn-3d w-full py-3 text-red-400 font-bold text-sm rounded-xl text-center"
                >
                  {t.closeProject}
                </button>
              </div>
            </nav>

            {/* 2. ZONE CENTRALE DE RENDU MEDIA */}
            <div className="flex-1 flex flex-col overflow-hidden relative z-10 transition-all duration-300 min-h-0 min-w-0 p-4 sm:p-6 md:p-8">
              {currentStep === 'slides' && (
                <SlideShowViewer script={script} projectName={projectInfo.name} language={contentLang} />
              )}
              {currentStep === 'audio' && (
                <AudioGenerator script={script} language={contentLang} />
              )}
              {currentStep === 'video' && (
                <VideoExporter script={script} projectName={projectInfo.name} language={contentLang} />
              )}
            </div>

            {/* 3. PROPRIETES (COLONNE DROITE) */}
            <aside 
              className={`panel border-t-0 border-b-0 border-r-0 flex flex-col overflow-y-auto custom-scroll shrink-0 z-30 transition-all duration-300 overflow-hidden absolute md:relative inset-y-0 right-0 bg-(--bg) md:bg-transparent ${isRightSidebarOpen ? 'w-80 opacity-100 translate-x-0' : 'w-80 md:w-0 opacity-0 translate-x-full md:translate-x-0 border-l-0'}`} 
              aria-label="Informations dépôt"
            >
              <div className="p-6 space-y-8 w-80">
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <div className="text-[10px] font-bold tracking-widest uppercase text-(--accent)">{t.properties}</div>
                    <button className="md:hidden text-white/50" onClick={() => setIsRightSidebarOpen(false)}>✕</button>
                  </div>
                  <h3 className="text-xl font-bold tracking-tight text-(--text-h) mt-2">{projectInfo.name}</h3>
                  {projectInfo.metadata?.owner && (
                    <p className="text-sm font-medium opacity-60">@{projectInfo.metadata.owner}</p>
                  )}
                </div>

                {projectInfo.metadata?.description && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">{t.description}</span>
                    <p className="text-sm leading-relaxed text-(--text-h) bg-black/30 p-4 rounded-xl border border-white/5 shadow-inner">
                      {projectInfo.metadata.description}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-black/30 p-3 rounded-xl border border-white/5 text-left shadow-inner">
                    <div className="text-[10px] font-bold uppercase tracking-widest opacity-60">{t.primaryLang}</div>
                    <div className="text-sm font-bold text-(--accent-secondary) mt-1">{projectInfo.metadata?.language || 'N/A'}</div>
                  </div>
                  <div className="bg-black/30 p-3 rounded-xl border border-white/5 text-left shadow-inner">
                    <div className="text-[10px] font-bold uppercase tracking-widest opacity-60">{t.starsCount}</div>
                    <div className="text-sm font-bold text-yellow-400 mt-1">⭐ {projectInfo.metadata?.stars || 0}</div>
                  </div>
                </div>

                <div className="pt-6 border-t border-(--border) space-y-4 text-sm font-medium">
                  <div className="flex justify-between items-center">
                    <span className="opacity-60">{t.estimatedTime}</span>
                    <span className="font-bold text-(--text-h)">~{duration} {t.estimatedMin}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="opacity-60">{t.textVolume}</span>
                    <span className="font-bold text-(--text-h)">{charCount.toLocaleString()} chars</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="opacity-60">{t.slidesCount}</span>
                    <span className="font-bold text-(--text-h)">{slides.length} slides</span>
                  </div>
                </div>

                {projectInfo.metadata?.url && (
                  <a
                    href={projectInfo.metadata.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-3d mt-6 block w-full text-center text-sm font-bold py-3.5 rounded-xl text-(--accent-secondary)"
                  >
                    {t.openGithub} ↗
                  </a>
                )}
              </div>
            </aside>

          </div>
        )}
      </main>

      {/* ─── ACCESSIBILITY SIDE DRAWER ───────────────────────────────── */}
      {isA11yOpen && (
        <div 
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity duration-300"
          onClick={() => setIsA11yOpen(false)}
        />
      )}
      <div 
        className={`fixed top-0 right-0 h-full w-full sm:w-96 panel border-t-0 border-b-0 border-r-0 z-50 shadow-2xl transition-transform duration-300 ease-in-out transform ${isA11yOpen ? 'translate-x-0' : 'translate-x-full'} flex flex-col justify-between p-6 sm:p-8 bg-(--bg)`}
        role="dialog" 
        aria-modal="true" 
      >
        <div className="flex items-center justify-between border-b border-(--border) pb-6">
          <h3 className="text-lg font-bold text-(--accent)">{t.a11yTitle}</h3>
          <button
            onClick={() => setIsA11yOpen(false)}
            className="btn-3d w-8 h-8 flex items-center justify-center rounded-full text-lg font-bold text-(--text-h) pb-1"
          >
            ×
          </button>
        </div>
        
        <div className="flex-1 py-8 space-y-8 overflow-y-auto custom-scroll text-left">
          
          <div className="space-y-4">
            <label className="text-[10px] font-bold tracking-widest uppercase opacity-60 block">{t.textSize}</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'normal', label: t.normal },
                { id: 'large', label: t.large },
                { id: 'xl', label: t.extraLarge }
              ].map(sz => (
                <button
                  key={sz.id}
                  onClick={() => setTextSize(sz.id)}
                  className={`py-3 sm:py-2.5 px-3 text-sm sm:text-xs font-bold rounded-xl text-center ${
                    textSize === sz.id ? 'btn-3d-primary' : 'btn-3d'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>

          <hr className="border-(--border)" />

          <div className="space-y-6">
            <label className="flex items-center justify-between cursor-pointer group panel p-4 rounded-xl hover:bg-white/5 transition-colors">
              <span className="text-sm font-bold text-(--text-h) group-hover:text-(--accent) transition-colors">{t.dyslexiaFont}</span>
              <input
                type="checkbox"
                checked={dyslexiaFont}
                onChange={(e) => setDyslexiaFont(e.target.checked)}
                className="w-5 h-5 accent-(--accent) cursor-pointer"
              />
            </label>
            
            <label className="flex items-center justify-between cursor-pointer group panel p-4 rounded-xl hover:bg-white/5 transition-colors">
              <span className="text-sm font-bold text-(--text-h) group-hover:text-(--accent) transition-colors">{t.highContrast}</span>
              <input
                type="checkbox"
                checked={highContrast}
                onChange={(e) => setHighContrast(e.target.checked)}
                className="w-5 h-5 accent-(--accent) cursor-pointer"
              />
            </label>
          </div>
        </div>

        <div className="border-t border-(--border) pt-6">
          <button
            onClick={() => setIsA11yOpen(false)}
            className="btn-3d-primary w-full text-sm py-4 px-4 rounded-xl text-center"
          >
            Fermer
          </button>
        </div>
      </div>

    </div>
  )
}

export default App