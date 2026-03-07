# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

HeroUI v3 Color Generator is a **Figma plugin** that generates color variable sets (base, foreground, hover, soft variants) from a base color using OKLab color space mixing. It creates Figma Variables in user-selected collections.

## Build Commands

```bash
npm run build          # Full build (code.ts + UI)
npm run build:code     # Plugin code only: tsc → dist/code.js
npm run build:ui       # UI only: vite → dist/index.html
npm run dev            # Build code once + watch UI for changes
npm run lint           # ESLint check
npm run lint:fix       # ESLint auto-fix
```

After building, reload the plugin in Figma with `Cmd+Shift+R`.

## Architecture

Figma plugins run in **two separate processes** communicating via `postMessage`:

```
code.ts (Figma sandbox)  ←→  src/ui/ (iframe)
   │                              │
   ├─ Figma Variables API         ├─ main.ts      — entry, events, plugin messages
   ├─ Collection management       ├─ ui-sync.ts   — DOM sync, toggle, preview
   └─ Variable creation           ├─ colors.ts    — pure color math (no DOM)
                                  ├─ index.html   — markup
                                  └─ style.css
```

**Two independent build chains** sharing `dist/`:
- `code.ts` → `tsc` → `dist/code.js` (Figma API, no bundler)
- `src/ui/*` → `vite` + `vite-plugin-singlefile` → `dist/index.html` (all JS/CSS inlined)

`emptyOutDir: false` in `vite.config.ts` is critical — without it, vite deletes `dist/code.js` on build.
The `manifest.json` points to both outputs in `dist/`.

## Key Conventions

- **Korean commit messages** with gitmoji prefix
- **Branches:** `dev` for development, `main` for production
- **No runtime dependencies** — vanilla TypeScript only
- **colors.ts is pure functions** — no DOM access, all color math isolated here
- **ui-sync.ts owns all DOM state** — mode toggles, input sync, preview rendering
- **main.ts owns plugin communication** — collection dropdown, generate button, `postMessage`
- ESLint uses `@figma/figma-plugins/recommended` rules; unused vars prefixed with `_`
