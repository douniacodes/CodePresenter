import { useState } from 'react'
import axios from 'axios'

export default function ScriptGenerator({ onScriptGenerated, onStatusUpdate, status, language }) {
  const [repoUrl, setRepoUrl]     = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const tFormDict = {
    en: {
      label: "GitHub Repository URL",
      placeholder: "Enter repository URL (e.g., https://github.com/...)",
      submit: "GENERATE PRESENTATION 🚀",
      processing: "Processing Repository...",
      statusMeta: "📡 Connecting to GitHub & retrieving repository information...",
      statusTree: "📂 Scanning directory structure and identifying files...",
      statusParse: "📄 Analyzing contents of key source files...",
      statusCompiling: "🤖 AI generating presentation script & translation...",
      statusInject: "✅ Presentation generated successfully!",
      guide: "The repository README.md and main project structure are analyzed with priority.",
      errorUrl: "❌ Invalid GitHub URL. Example: https://github.com/user/repo"
    },
    fr: {
      label: "Adresse du Dépôt GitHub",
      placeholder: "Saisir l'adresse du dépôt (ex: https://github.com/...)",
      submit: "GÉNÉRER LA PRÉSENTATION 🚀",
      processing: "Traitement du Dépôt...",
      statusMeta: "📡 Connexion à GitHub et récupération des informations...",
      statusTree: "📂 Analyse de l'arborescence et identification des fichiers...",
      statusParse: "📄 Analyse du contenu des fichiers principaux...",
      statusCompiling: "🤖 L'IA génère le script de présentation et la traduction...",
      statusInject: "✅ Présentation générée avec succès !",
      guide: "Le fichier README.md et la structure principale du projet sont analysés en priorité.",
      errorUrl: "❌ URL GitHub invalide. Exemple : https://github.com/user/repo"
    }
  }
  const tForm = tFormDict[language] || tFormDict.en

  // ─── Helpers GitHub ────────────────────────────────────────────────────────

  const extractRepoInfo = (url) => {
    const match = url.trim().match(/github\.com\/([^/]+)\/([^/#?]+)/)
    if (!match) return null
    return { owner: match[1], repo: match[2].replace(/\.git$/, '') }
  }

  const getGitHeaders = () => {
    const token = import.meta.env.VITE_GITHUB_TOKEN
    return token ? { Authorization: `token ${token}` } : {}
  }

  const fetchRepoMeta = async (owner, repo) => {
    const { data } = await axios.get(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: getGitHeaders()
    })
    return data
  }

  const fetchRepoFiles = async (owner, repo, defaultBranch) => {
    const { data } = await axios.get(
      `https://api.github.com/repos/${owner}/${repo}/git/trees/${defaultBranch}?recursive=1`,
      { headers: getGitHeaders() }
    )
    return data.tree.filter(f => f.type === 'blob').map(f => f.path)
  }

  const fetchFileContent = async (owner, repo, filePath) => {
    try {
      const { data } = await axios.get(
        `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`,
        { headers: getGitHeaders() }
      )
      return atob(data.content.replace(/\n/g, ''))
    } catch {
      return null
    }
  }

  // ─── Sélection des fichiers les plus pertinents ────────────────────────────

  const selectKeyFiles = (allFiles) => {
    const priority = []
    const docFiles = [
      'README.md', 'README.mdx', 'package.json', 'pyproject.toml',
      'Cargo.toml', 'go.mod', 'composer.json', 'pom.xml'
    ]
    for (const f of docFiles) {
      if (allFiles.includes(f)) priority.push(f)
    }

    const srcFiles = allFiles.filter(f =>
      /\.(js|jsx|ts|tsx|py|java|go|rs|rb|php|cs|cpp|c|swift|kt)$/i.test(f) &&
      !/node_modules|dist\/|build\/|\.min\.|\.test\.|\.spec\.|__tests__|vendor\//i.test(f)
    ).slice(0, 5)

    priority.push(...srcFiles)
    return [...new Set(priority)].slice(0, 8)
  }

  // ─── Appel OpenRouter ──────────────────────────────────────────────────────

  const generateScript = async (repoMeta, filesContents) => {

    const filesBlock = filesContents
      .filter(f => f.content)
      .map(f => `### ${f.path}\n${f.content.substring(0, 1500)}`)
      .join('\n\n---\n\n')

    const systemPrompt = `You are an expert technical presenter. You generate ONLY valid JSON, without markdown blocks, and with no text before or after.
CRITICAL TECHNICAL TRANSLATION RULE: When writing content in any language (especially French), NEVER translate technical terms, programming languages, libraries, tools, frameworks, or brand names. For example, "React", "JavaScript", "TypeScript", "Tailwind", "Vite", "Node", "Frontend", "Backend", "API" MUST remain exactly as written in English. DO NOT translate "React" to "Réagir". Keep all tech jargon in its original English form.`

    const targetLangName = language === 'fr' ? 'French' : 'English'

    const userPrompt = `Here is a GitHub repository to present:

**Name**: ${repoMeta.name}
**Owner / Author**: ${repoMeta.owner?.login}
**Description**: ${repoMeta.description || 'Not provided'}
**Primary Language**: ${repoMeta.language || 'Not detected'}
**Stars**: ${repoMeta.stargazers_count} ⭐
**Forks**: ${repoMeta.forks_count}
**Last Update**: ${new Date(repoMeta.updated_at).toLocaleDateString('en-US')}

**Key code and config modules analyzed**:
${filesBlock}

---

Generate a presentation of 8 slides based ONLY on this real project.
The target language for this presentation is: ${targetLangName}.

CRITICAL: If the repository README or code comments are in another language, you MUST translate ALL output fields (projectName, slide titles, and contents) into ${targetLangName} so that it is fully accessible to our audience.
IMPORTANT TECHNICAL RULE: DO NOT translate brand names, framework names, programming languages, or tech jargon. For example, "React", "Tailwind", "JavaScript", "TypeScript", "Node.js", "Vite" MUST NOT be translated (e.g., never translate "React" to "Réagir"). Keep them in their original technical form.

Respond ONLY with this JSON structure (do not wrap in markdown fences, do not output any other text):
{
  "projectName": "Short project name",
  "slides": [
    {
      "title": "Title (max 5 words)",
      "content": "2 to 4 narrative sentences explaining this part. Write clean narrative sentences. Do not use list items, bullet points, or step numbers."
    }
  ]
}

Required structure of the 8 slides:
1. Title & Creator — Name of the project, who created it, when, and context.
2. The Problem — What specific business or developer problem this project solves.
3. The Solution — What the tool actually does, major high-level features.
4. Technical Stack — Key frameworks, packages, and tools found in package configs.
5. Code Architecture — Repository tree, showing key folders and their purposes.
6. How it Works — Main execution path, usage commands, or entry point.
7. Use Cases — Who uses this project, what real benefits they get (time saved, access).
8. Conclusion — Key strengths, numbers (${repoMeta.stargazers_count} stars, ${repoMeta.forks_count} forks) and next steps.

REMINDER: Slide titles must be under 5 words. Content must be 2-4 narrative sentences. Translate all inputs to ${targetLangName}.`

    const requestBody = {
      model: 'openai/gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userPrompt }
      ],
      temperature: 0.3,
      max_tokens: 2200
    }

    // Attempt to call the secure Vercel backend function first
    let response;
    try {
      response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      })
    } catch {
      // Local development or network error fallback
    }

    // If the Vercel API is not available (e.g. running local Vite without Vercel CLI), fallback to direct call if VITE_ key exists
    if (!response || response.status === 404) {
      const apiKey = import.meta.env.VITE_OPENROUTER_API_KEY
      if (!apiKey) {
        throw new Error(
          language === 'fr'
            ? "Erreur de sécurité : Impossible de contacter le backend sécurisé et aucune clé API locale n'a été trouvée."
            : "Security error: Secure backend unreachable and no local API key found."
        )
      }
      
      response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify(requestBody)
      })
    }

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(`API Error ${response.status}: ${errText}`)
    }

    const data = await response.json()
    const raw  = data.choices?.[0]?.message?.content

    if (!raw) throw new Error("Empty response from AI model. Please try again.")

    const cleaned = raw
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/,  '')
      .trim()

    let parsed
    try {
      parsed = JSON.parse(cleaned)
    } catch (parseErr) {
      console.error('Raw response could not be parsed:', raw)
      throw new Error(`Invalid JSON returned by AI model. Please try again.`, { cause: parseErr })
    }

    if (!Array.isArray(parsed.slides) || parsed.slides.length === 0) {
      throw new Error('Invalid JSON structure: "slides" array is missing or empty.')
    }

    return parsed
  }

  // ─── Orchestration principale ──────────────────────────────────────────────

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsLoading(true)

    const repoInfo = extractRepoInfo(repoUrl)
    if (!repoInfo) {
      onStatusUpdate(tForm.errorUrl)
      setIsLoading(false)
      return
    }

    try {
      onStatusUpdate(tForm.statusMeta)
      const repoMeta = await fetchRepoMeta(repoInfo.owner, repoInfo.repo)

      onStatusUpdate(tForm.statusTree)
      const allFiles = await fetchRepoFiles(repoInfo.owner, repoInfo.repo, repoMeta.default_branch)
      const keyFiles = selectKeyFiles(allFiles)

      onStatusUpdate(tForm.statusParse)
      const filesContents = await Promise.all(
        keyFiles.map(async (path) => ({
          path,
          content: await fetchFileContent(repoInfo.owner, repoInfo.repo, path)
        }))
      )

      onStatusUpdate(tForm.statusCompiling)
      const parsed = await generateScript(repoMeta, filesContents)

      const fullScript = parsed.slides
        .map(s => `${s.title}\n${s.content}`)
        .join('\n\n')

      onScriptGenerated({
        script: fullScript,
        repoInfo,
        projectName: parsed.projectName || repoInfo.repo,
        slides: parsed.slides,
        projectMetadata: {
          description: repoMeta.description,
          stars:       repoMeta.stargazers_count,
          forks:       repoMeta.forks_count,
          language:    repoMeta.language,
          license:     repoMeta.license?.name,
          url:         repoMeta.html_url,
          owner:       repoMeta.owner?.login,
          updated:     new Date(repoMeta.updated_at).toLocaleDateString('fr-FR'),
          topics:      repoMeta.topics || []
        }
      })

      onStatusUpdate(tForm.statusInject)
    } catch (err) {
      console.error(err)
      
      // Handle GitHub API Rate Limit nicely
      if (err.response && err.response.status === 403 && err.response.headers && err.response.headers['x-ratelimit-remaining'] === '0') {
        const resetTime = new Date(err.response.headers['x-ratelimit-reset'] * 1000).toLocaleTimeString()
        onStatusUpdate(
          language === 'fr'
            ? `❌ Erreur : Limite d'appels GitHub atteinte. Veuillez patienter jusqu'à ${resetTime} ou ajouter un VITE_GITHUB_TOKEN.`
            : `❌ Error: GitHub API rate limit exceeded. Please wait until ${resetTime} or configure a VITE_GITHUB_TOKEN.`
        )
      } else {
        onStatusUpdate(`❌ Error: ${err.message || 'An unexpected error occurred.'}`)
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-6 bg-transparent text-left">
      <form onSubmit={handleSubmit} className="space-y-5">
        
        {/* URL Input */}
        <div className="space-y-2">
          <label className="block text-xs font-bold tracking-widest text-(--text-h) opacity-70 uppercase">
            {tForm.label}
          </label>
          <div className="relative flex items-center group">
            <svg className="absolute left-4 w-5 h-5 text-(--accent) group-focus-within:animate-pulse transition-all" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
            <input
              type="url"
              placeholder={tForm.placeholder}
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              className="w-full pl-12 pr-4 py-4 text-sm font-sans rounded-2xl bg-black/40 border border-white/10 backdrop-blur-md focus:outline-none focus:border-(--accent) focus:ring-1 focus:ring-(--accent) text-white placeholder-white/30 transition-all shadow-[inset_0_2px_10px_rgba(0,0,0,0.5)]"
              required
              disabled={isLoading}
            />
          </div>
        </div>

        {/* Submit button */}
        <button
          type="submit"
          disabled={isLoading}
          className={`w-full relative overflow-hidden font-sans font-extrabold text-sm uppercase tracking-widest py-4 px-4 rounded-2xl transition-all duration-300 cursor-pointer flex items-center justify-center ${
            isLoading
              ? 'bg-white/5 border border-white/10 text-white/40 cursor-not-allowed'
              : 'btn-3d-primary shadow-[0_0_25px_rgba(249,115,22,0.3)] hover:shadow-[0_0_35px_rgba(249,115,22,0.5)]'
          }`}
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" />
              {tForm.processing}
            </span>
          ) : (
            tForm.submit
          )}
        </button>
      </form>

      {/* Live Ingestion Status */}
      {isLoading && status && (
        <div className="glass-slide-card rounded-2xl p-5 flex items-center gap-4 mt-6 border border-white/10 shadow-[inset_0_0_20px_rgba(0,0,0,0.5)]">
          <div className="relative flex h-3 w-3 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-(--accent) opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-(--accent)"></span>
          </div>
          <p className="text-sm font-bold text-(--accent-secondary) leading-relaxed text-left">
            {status}
          </p>
        </div>
      )}

      {/* Guide notice */}
      {!isLoading && (
        <div className="mt-8 flex items-start gap-3 opacity-50 transition-opacity hover:opacity-80">
          <div className="w-1.5 h-1.5 rounded-full bg-(--accent) shrink-0 mt-1.5 animate-pulse" />
          <p className="text-xs font-medium leading-relaxed text-left">
            {tForm.guide}
          </p>
        </div>
      )}

    </div>
  )
}