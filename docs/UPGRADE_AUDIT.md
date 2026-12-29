# VoScalp Upgrade Audit (v2.0 → v3.0)

**Auditor / Engineer:** Aaron Blevens (`ablevens76`) & Google Antigravity  
**Date:** 2026-12-27  
**Target Path:** `VoScalp/`

---

## Pre-Upgrade Forensic Findings (v2.0)

Original v2.0 was an exported Google AI Studio prototype (`README.md` → `ai.studio/apps/drive/...`) with the following gaps:

| Category | Exact Pre-Upgrade Citation | Finding |
| --- | --- | --- |
| **Security / API-Key Wall** | `vite.config.ts:13-16` | Bundled `env.GEMINI_API_KEY` directly into shipped client JS via Vite `define` (`process.env.API_KEY` / `process.env.GEMINI_API_KEY`). |
| **Blocked UX** | `App.tsx:11-12`, `components/ApiKeyModal.tsx:8-43` | Un-dismissible modal blocked the entire application when no Gemini key was present. |
| **Offline Breakage** | `index.html:7-28`, `index.html:46-56` | Runtime `https://cdn.tailwindcss.com` script + dead `https://aistudiocdn.com` importmap broke offline use and conflicted with Vite bundling. |
| **Linguistic / Ethical Risk** | `types.ts:15-25`, `services/geminiService.ts:4-20` | Prompted an LLM for stereotyped "eye dialect" across cultural accents (`AAVE`, `Patois`, `French-Coded`, `German-Coded`, `Old English`) rather than real phonetics. |
| **Broken Parsing** | `App.tsx:27-38`, `components/LimitsTab.tsx:22` | Flattened all newlines via `split(/\s+/)`, destroying verse lines, rhymes, meter, and beat positions; no syllabifier or G2P existed. |
| **Reliability & Error Handling** | `services/geminiService.ts:75-80`, `components/ExportPanel.tsx:70-81`, `services/tts.ts:29-32` | Swallowed JSON parse errors silently, called unawaited `navigator.clipboard.writeText`, used blind `setTimeout` instead of Web Speech API lifecycle events, and selected a French voice for English TTS preview. |
| **Accessibility & Dead Code** | `components/WordCard.tsx:33-39`, `components/MixingBoard.tsx:36`, `App.tsx:1` | Clickable `<div>` dots with no keyboard/ARIA semantics, unlinked `<label>`, unused `useEffect` import, undefined `text-studio-400`/`500` classes, and zero `typecheck`/`lint`/`test`/CI. |
| **Dependencies** | `package.json:12,14` | Shipped `@google/genai` and `uuid` purely to serve the API-key wall and generate IDs (`crypto.randomUUID()` wasn't even needed once IDs became deterministic). |

---

## Round 1 — Transformation

Rebuilt VoScalp into an **offline, deterministic Phonetic Prosody, Meter Scansion & Vocal Prompting Workbench (`v3.0.0`)**:

1. **Removed** `GEMINI_API_KEY` bundling, `ApiKeyModal`, `geminiService.ts`, CDN Tailwind, CDN importmap, `@google/genai`, `uuid`, and legacy root source files.
2. **Built `src/phonetics/` pure TypeScript engine** (zero browser-only deps, Node 24 native `node --test` runnable):
   - `arpabetIpa.ts`: Full 39-phoneme ARPAbet ↔ IPA converter (`AH0 → ə`, `AH1 → ʌ`, `ER0 → ɚ`, `ER1 → ɝ`, syllable-initial `ˈ`/`ˌ`), Maximal Onset syllabifier, F1-proxy vowel openness & melisma/belt scoring, plosive & sibilant acoustic load counters.
   - `lexicon.ts`: Compact independently curated General American ARPAbet lexicon (**1,904 entries**) + **24 English homographs** with distinct sense glosses + function-word prosody table.
   - `g2p.ts`: Override → homograph → lexicon → allomorphic morphology (`-s/-es/-ed/-ing/-ly/-ness/-less/-ment/-ful/-er/-est`, g-drop) → contextual rule-based English G2P fallback, plus 4 non-caricatured phonology profiles (`standard`, `non_rhotic`, `casual_sung`, `crisp_diction`).
   - `rhyme.ts`: End rhyme scheme detector (exact, multi-syllable/feminine, identical, slant/assonance, consonance), internal rhyme detector, assonance vowel chains, and phonetic onset alliteration detector.
   - `meter.ts`: Classical foot scansion (iambic, trochaic, anapestic, dactylic, spondaic, mixed/free), downbeat clash detection, BPM-synced syllables/bar groove envelope warnings (2/4–7/8 time signatures), and SVG stress-arc coordinate generator.
   - `promptCompiler.ts`: Deterministic Suno, Udio, Local TTS/IPA, and `voscalp.phonetic-ir/v3` JSON compiler + BPM-synced `.lrc` exporter + client-side downloads.
   - `demos.ts`: 4 original, zero-copyright showcase pieces (*Neon Harbor*, *Clockwork Cadence*, *Lanterns on the Moor*, *Brass & Glass*).
3. **Built offline studio UI (`src/components/`, `src/styles/studio.css`)**:
   - Custom handcrafted DAW-inspired CSS (zero Tailwind CDN, zero external font requests, WCAG AA+ contrast, responsive grid, `prefers-reduced-motion`).
   - Interactive Mixing Board with line headers, rhyme/meter/density/belt badges, homograph sense pickers, lock/stress/pause accessible controls.
   - Scansion & Flow tab with interactive SVG stress-arc scope, beat-grid markers, BPM density bar chart, internal rhyme/alliteration/assonance panels.
   - Prompt Studio tab with 4 output targets, Copy, Export `.txt`/`.lrc`/`.json`, and lifecycle-safe Web Speech API preview.
   - IPA & Limits reference tab with filterable 39-phoneme chart and honest linguistic disclosures.
4. **Added portfolio polish**: handcrafted `docs/assets/banner.svg`, `public/favicon.svg`, `LICENSE` (MIT), `.github/workflows/ci.yml` (`node-version: "24"`), `eslint.config.js`, `README.md`, and `tests/phonetics.test.ts`.

### Round 1 Verification Failures Found
- `tsc --noEmit`: 2 strict errors (`src/App.tsx:1` unused `React`, `src/phonetics/meter.ts:136` narrowed `reduce()` accumulator).
- `node --test`: 17/19 passed, **2 failed**:
  1. `heart`/`hurt` consonance returned `'none'` because General American encodes `/ɝ/` as single token `ER` without exposing the latent coda `R`.
  2. `Clockwork Cadence` demo placed multisyllabic rhymes (`static/dramatic`, `measure/treasure`, `motion/ocean`) purely internally rather than demonstrating multisyllabic end-rhyme pairs too.

---

## Critique 1 (Adversarial Domain, Senior Dev, Security & UX Review)

Beyond the 2 typecheck errors and 2 test failures:
1. **Phonology**: `ER` syllables needed latent `R` exposure for rhotic consonance (`heart`/`hurt`, `turn`/`barn`, `bird`/`card`).
2. **Prosody Notation UX**: `detectEndRhymes()` assigned singleton letters *after* paired letters, producing non-standard schemes like `B C D E A A` instead of chronological `A B C D E E`.
3. **Key Parity Bug**: `src/phonetics/index.ts` re-implemented a slightly different `tentativeNorm` regex instead of reusing `tokenizeWord()` from `g2p.ts` — risking missed overrides on words wrapped in punctuation.
4. **React State / Timer Hygiene**:
   - Clearing a word's custom respelling left `customRespelling: ''` in `wordOverrides`, falsely leaving `Reset Word Edits` enabled.
   - Toast `setTimeout` timers in `App.tsx` and `PromptCompilerPanel.tsx` were not tracked or cleared on unmount, and TTS wasn't stopped when unmounting `PromptCompilerPanel`.
5. **Code Clarity**: `src/phonetics/arpabetIpa.ts` had a redundant `VALID_ONSETS` → loop → `.add()/.delete('T H')` initialization block.
6. **Lexicon Coverage & Demo Craft**: 5 common words in demos (`train`, `like`, `hidden`, `once`, `clash`) plus `boom` (`booming`), `plain`, `balm`, `pane` triggered rule fallback. `Lanterns on the Moor` ended on `moor` (`M UH1`) / `shore` (`SH AO1`) under non-rhotic RP dropping, breaking its intended chorus rhyme. `Brass & Glass` description said "6 live homographs" without noting 11 total word occurrences.

---

## Round 2 — Fixes & Hardening

1. Removed unused `React` import in `src/App.tsx`; typed `weights: number[]` in `src/phonetics/meter.ts`.
2. Fixed rhotic `ER` coda extraction for consonance in `src/phonetics/rhyme.ts` and added Pass 5 chronological rhyme-letter canonicalization (`A B C C` convention).
3. Replaced `VALID_ONSETS` mutation block in `src/phonetics/arpabetIpa.ts` with a single declarative `VALID_ONSET_KEYS` Set.
4. Reused `tokenizeWord()` directly in `src/phonetics/index.ts` for guaranteed override-key parity.
5. Added ref-managed toast timeout cleanup + unmount `stopSpeech()` in `src/App.tsx` & `src/components/PromptCompilerPanel.tsx`, and auto-pruned empty `wordOverrides` entries in `App.tsx`.
6. Added 9 missing core words (`boom`, `train`, `like`, `hidden`, `once`, `clash`, `plain`, `balm`, `pane`) to `src/phonetics/lexicon.ts` (**1,904 total verified entries**), upgraded `Clockwork Cadence` to exhibit `A A B B C C D D` with 6 multisyllabic end rhymes + 2 internal rhymes + 1 overcrowded bar, updated `Lanterns on the Moor` to `A B A B C C` even under non-rhotic `/r/` drop, and clarified `Brass & Glass` description (6 unique / 11 occurrences).
7. Expanded `tests/phonetics.test.ts` to assert chronological rhyme-letter ordering and verified 0 security hits across repo (`GEMINI_API_KEY`, `aistudiocdn`, `tailwindcss`, `@google/genai`, `dangerouslySetInnerHTML`, `eval(`, `new Function`, `innerHTML`).

### Round 2 Final Verification Results

| Check | Result |
| --- | --- |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** — 0 errors |
| `npm run lint` (`eslint src tests`) | **PASS** — 0 errors, 0 warnings |
| `npm test` (`node --test tests/phonetics.test.ts`) | **PASS** — 19/19 tests across 7 suites (196.6 ms) |
| `npm run build` (`vite build`) | **PASS** — `dist/index.html` 0.69 kB (gzip 0.43 kB), CSS 19.89 kB (gzip 4.39 kB), JS 357.88 kB (gzip 112.93 kB) |
| All 4 demo presets lexicon coverage | **100%** on all 4 presets |
| Legacy secret/CDN/XSS grep | **0 matches** |
