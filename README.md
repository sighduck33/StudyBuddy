# StudyBuddy — College Mathematics AI Tutor

An adaptive college and undergraduate mathematics tutoring web application powered by Google's `@google/genai` SDK, KaTeX equation rendering, and independent symbolic/numerical verification with Nerdamer and Math.js.

## Features

- **Adaptive Step-by-Step Tutoring**: Automatically infers student comfort level from conversation context—explaining foundations for beginners, diagnosing errors in partial attempts, giving targeted hints, and presenting concise derivations for advanced students.
- **Multimodal Problem Extraction & Confirmation**: Upload, drag-and-drop, or paste images of handwritten or printed math problems (`PNG`, `JPEG`, `WebP`, `GIF` up to 8 MB). StudyBuddy extracts the notation with uncertainty flags and lets you review and edit the transcription before solving.
- **Independent Mathematical Verification**: Evaluates algebraic equivalence, derivatives, antiderivatives, and numerical expressions using Nerdamer and Math.js, and transparently reports when a formal proof or conceptual explanation cannot be computationally verified.
- **Optional Web Research Grounding**: Toggleable Google Search grounding for educational references, kept strictly separate from mathematical verification.
- **Local Session Management**: Persists conversation threads in `localStorage` with rename, delete, and confirmed clear-all controls.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, KaTeX (`react-markdown`, `remark-math`, `rehype-katex`)
- **Backend**: Express + TypeScript (`server.ts`) for local/container development and Vercel Serverless Functions (`api/*.ts`)
- **AI Engine**: Official `@google/genai` SDK (default configurable model: `gemini-4-hydrogen`)
- **Math Verification**: `nerdamer` (symbolic CAS) + `mathjs` (numerical/matrix checks)
- **Testing**: Vitest

## Environment Variables

Copy `.env.example` to `.env` and configure your server-side variables:

```bash
cp .env.example .env
```

- `GEMINI_API_KEY`: Your Google Gemini API key (server-side only; never exposed to the browser)
- `GEMINI_MODEL`: Configurable model identifier (default: `gemini-4-hydrogen`)
- `GEMINI_THINKING_LEVEL`: Optional reasoning depth (`LOW`, `MEDIUM`, `HIGH`, `XHIGH`; default: `HIGH`)
- `PORT`: Server port (default: `3000`)

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Testing & Verification

```bash
npm run lint
npm test
npm run build
```

## Vercel Deployment

1. Push the repository to GitHub (`.env` is gitignored).
2. Import the project in Vercel (Hobby tier compatible).
3. Add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) in Vercel Project **Settings → Environment Variables**.
4. Vercel builds the Vite frontend (`npm run build` → `dist/`) and automatically deploys `/api/chat`, `/api/interpret-image`, `/api/verify`, and `/api/health` from the `api/` directory.
