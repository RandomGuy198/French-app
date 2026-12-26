# French Mastery — Studio

A self-contained, offline-capable French learning studio redesigned with the Coroq **Distilled Copper, Molten Flame & Soot Refractive Glass** visual system, while keeping every dataset, SM-2 schedule, quiz mode, offline MP3 recording, and `localStorage` schema intact.

## Highlights

- **Complete Dataset Preserved**: 2,580 French words across 54 categories (A0–B2), 38 course chapters (A0–A2) with 140 interactive exercises, and 6,113 offline MP3 audio files in `audio/`.
- **Coroq Design & Micro-Interactions**:
  - Typography: `Archivo Variable`, `Inter Variable`, `IBM Plex Mono`, and `IBM Plex Sans` served locally from `fonts/`.
  - Refractive glass surfaces (`.glass`) with diagonal rim sheen, pointer-tracked specular spotlights, and Chromium SVG bezel refraction (`[data-refract]`).
  - Liquid-pour dual-wave meniscus CTA button (`.pour`), tactile acoustic play button (`.pb`), beveled `<kbd>` keycap hints, condensing top navigation with spring indicator, and floating spirit-level dock (`#dockLevel`).
  - Instanced WebGL2 ember particle backdrop (`#ambientParticles`) with automatic 2D canvas fallback and motion controls (`Full` / `Reduced` / `Paused`).
  - Four metallic finishes (`Copper`, `Brass`, `Silver`, `Verdigris`) plus `Dark Soot` default and `Warm Vapor Parchment` light theme.
  - Custom dual-tone SVG icon set and deterministic geometric poster art (zero raw emoji UI icons).
- **Core Learning Features**:
  - **Atelier**: Word card stage with IPA, notes, bilingual examples, normal & `0.7x` audio, swipe navigation, category carousel, and Topics quick picker.
  - **SM-2 Flashcards**: Spaced repetition with daily new-card caps, flip/rate shortcuts (`Space`/`Enter`, `1`–`5`), and interval previews.
  - **Quiz Studio**: Six modes (`Listen & Type`, `French → English`, `English → French`, `Multiple Choice`, `Timed Sprint 60s`, `Speaking Drill`), French accent bar, and `1`–`4` hotkeys.
  - **Course**: 38 searchable chapters with CEFR filters, completion tracking, and inline exercises.
  - **Lexicon**: Fast CEFR-filterable search across all 2,580 words with inline audio playback.
  - **Dashboard & Analytics**: Daily XP goal ring, 7-day streak calendar, Word of the Day, Daily Quests, 90-day study heatmap, and CEFR mastery bars.
  - **Settings & Backup**: Theme, metallic finish, atmosphere motion, sound effects, audio rate, custom name, JSON export/import, and reset.
- **Offline `file://` & GitHub Pages Safe**:
  - Vite + `vite-plugin-singlefile` compiles into a single self-contained `dist/index.html` and synchronizes repo-root `index.html`.
  - Classic IIFE `<script>` placed at the end of `<body>` so opening `index.html` directly over `file://` works without CORS errors.
  - All asset paths are relative (`./fonts/`, `./scene/`, `audio/`) so subpath hosting such as `/French-app/` works cleanly.

## Project Structure

```text
French-app/
├── audio/                  # 6,113 offline MP3 recordings
├── fonts/                  # 11 local WOFF2 font files (Archivo, Inter, IBM Plex)
├── scene/                  # Hero backdrop stills (AVIF/WebP)
├── scripts/
│   ├── extract-audio.js
│   └── recover-data.mjs    # Re-extracts vocabulary, chapters, and exercises
├── src/
│   ├── index.html          # Shell markup
│   ├── main.js             # Entry point
│   ├── app.js              # Learning studio controller & state
│   ├── styles.css          # Stylesheet entrypoint
│   ├── styles/             # coroq-tokens, surfaces, shell, views
│   ├── lib/                # coroq-fx, coroq-icons, speech, voice
│   └── data/               # vocabulary, course-chapters, course-exercises, audio-map JSON
├── tests/
│   ├── voice-selection.test.mjs
│   ├── data-integrity.test.mjs
│   └── check-dist.mjs
├── dist/index.html         # Single-file build output
├── index.html              # Synced copy for GitHub Pages / file://
└── vite.config.js          # Static middleware, #coroq-fonts injection, classic script hook
```

## Development & Verification

```bash
npm install
npm run dev          # Local Vite dev server with MP3 range support
npm run build        # Build dist/index.html and sync root index.html
npm test             # Run voice, data-integrity, and dist checks
npm run recover-data # Regenerate JSON datasets from source archive
```

## Preserved `localStorage` Keys

All existing user progress keys remain backward-compatible:
`srsData`, `frenchProgress`, `gamState`, `appSettings`, `customFrenchWords`, `errorLog` (plus `coroq:scene-settings` for finish, theme, and motion preferences).
