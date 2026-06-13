# CodePresenter Studio 🚀

**CodePresenter Studio** (formerly CodeNarrator) is an accessible, modern, AI-powered tool that automatically converts any public GitHub repository into a full presentation package. It was designed to bridge the gap between technical and non-technical audiences, making open-source codebases understandable, presentable, and accessible to everyone.

## ✨ Features

- **Automated AI Analysis:** Enter a GitHub URL and the app automatically parses the repository tree and key files (README, package configs, entry points).
- **Presentation Deck Generation:** It generates a structured 8-slide presentation explaining the project's architecture, use cases, and technical stack.
- **Interactive Slide Viewer:** A dynamic, perfectly responsive "glassmorphic" slide viewer that prevents overflow and looks stunning on all devices.
- **Dynamic Audio Narration:** Uses the native SpeechSynthesis API to read the slides aloud, with an interactive word-by-word highlight feature that allows users to click on any word to start reading from there.
- **Video Export (Client-Side):** Compiles the slides and audio into a downloadable `.mp4` video directly in your browser using FFmpeg via WebAssembly (wasm), meaning no backend server is required.
- **Extreme Accessibility (A11y):**
  - High Contrast Mode
  - Dyslexia-Friendly Font Toggle
  - Dynamic Text Sizing (Normal, Large, Extra Large)
  - Full Responsive UI with Mobile Drawers

## 🛠️ Tech Stack

- **React & Vite:** Fast frontend rendering.
- **TailwindCSS:** Modern glassmorphism, glowing neons, and 3D interactive button designs.
- **OpenRouter (GPT-4o-mini):** AI model used to summarize the GitHub codebase.
- **FFmpeg.wasm:** In-browser video rendering.
- **dom-to-image & jsPDF:** For slide capturing and PDF exports.

## 🚀 Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up Environment Variables:**
   Create a `.env` file in the root directory:
   ```env
   VITE_OPENROUTER_API_KEY=your_openrouter_api_key_here
   VITE_GITHUB_TOKEN=your_github_token_here  # Optional: For higher rate limits
   ```

3. **Run Development Server:**
   ```bash
   npm run dev
   ```

## 🔒 Security Note

CodePresenter Studio is a purely **frontend** application. All AI parsing and video generation happen either on the client side or via direct API calls from the browser.
**Important for Production Deployment:** Because environment variables like `VITE_OPENROUTER_API_KEY` and `VITE_GITHUB_TOKEN` are exposed to the client in Vite, deploying this app to a public URL as-is will expose your API keys. 
To securely host this in production, you must set up a backend proxy server (e.g., Node.js/Express or Vercel Serverless Functions) to handle the GitHub and OpenRouter API calls, securely keeping the keys hidden from the frontend.

## 🎨 Design System

CodePresenter uses a **"Creative Dark"** theme featuring:
- Glassmorphic panels with `backdrop-blur`.
- Deep dark backgrounds (`#0a0a0f`).
- Neon Orange (`#f97316`) and Cyan (`#06b6d4`) glowing accents.
- Highly tactile `.btn-3d` utility classes for satisfying button interactions.

---
*Created to improve GitHub accessibility for all.*
