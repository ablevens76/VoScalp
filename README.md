<div align="center">
  <img src="./docs/assets/banner.svg" alt="VoScalp v3 Banner" width="100%" />

  <br />

  [![CI](https://img.shields.io/badge/CI-Node%2024%20%7C%20TS%205.8%20%7C%20Vite%206-38bdf8?style=flat-square)](./.github/workflows/ci.yml)
  [![Offline](https://img.shields.io/badge/Runtime-100%25%20Offline%20%7C%20Zero%20API%20Keys-34d399?style=flat-square)](#quickstart)
  [![Tests](https://img.shields.io/badge/Tests-node%3Atest%20Native-f59e0b?style=flat-square)](#verification)
  [![License](https://img.shields.io/badge/License-MIT-a78bfa?style=flat-square)](./LICENSE)

  **Phonetic Prosody, Meter Scansion & Vocal Prompting Workbench**  
  *Real English G2P (ARPAbet ↔ IPA) • Rhyme / Assonance / Alliteration • BPM Beat-Grid Density • Suno / Udio / TTS / `.lrc` / `.json` Compiler*
</div>

---

## Why VoScalp v3?

AI vocal generators (Suno, Udio) and local TTS pipelines (Piper, Kokoro, XTTS) routinely mispronounce homographs (*read*, *live*, *lead*, *wind*, *tear*, *record*), choke on overcrowded bars, or place weak syllables on strong musical downbeats.

**VoScalp v3** started as a thin Google AI Studio prototype gated behind a mandatory `GEMINI_API_KEY` modal. It has been rebuilt from the ground up into a **100% local, zero-key, scientifically grounded phonetic workstation** with zero external CDNs, zero runtime LLM walls, and zero stereotyped "eye dialect" prompts.

Everything runs deterministically in your browser (and in pure Node 24 TypeScript modules you can import directly into scripts or tests).

---

## Architecture

```mermaid
flowchart LR
    Input["Lyrics + [Section] Tags + BPM / Key / Feel"] --> G2P["G2P Engine (src/phonetics/g2p.ts)"]
    Lex["Curated Lexicon + 24 Homographs"] --> G2P
    G2P --> Morph["Allomorphic Morphology (-s/-ed/-ing/-ly)"]
    G2P --> Rule["Contextual Rule-Based G2P Fallback"]
    G2P --> Phon["Phonology Profiles (Rhotic / Non-Rhotic / Sung)"]
    Phon --> Syl["Maximal-Onset Syllabifier & ARPAbet↔IPA"]
    Syl --> Mel["Melisma / Vowel Openness & Acoustic Load"]
    Syl --> Rhyme["Rhyme, Internal, Assonance & Onset Alliteration"]
    Syl --> Meter["Meter Scansion, Stress-Arc & BPM Density"]
    Mel --> UI["Mixing Board & Stress-Arc SVG Studio"]
    Rhyme --> UI
    Meter --> UI
    UI --> Comp["Prompt Compiler (Suno / Udio / TTS / IR JSON / .lrc)"]
```

---

## Signature Features

| Module | What It Actually Computes |
| --- | --- |
| **G2P & ARPAbet ↔ IPA** | Curated General American ARPAbet lexicon + 24 homographs with sense pickers + plural/past allomorphy (`sparks` `/s/`, `drums` `/z/`, `wishes` `/ɪz/`, `drifted` `/ɪd/`) + contextual rule-based fallback. Exact schwa (`AH0 → ə` vs `AH1 → ʌ`) and schwar (`ER0 → ɚ` vs `ER1 → ɝ`) handling, syllable-initial IPA stress (`ˈ` / `ˌ`), and Maximal Onset syllabification. |
| **Melisma & Acoustic Load** | F1-proxy vowel openness and coda sonority scoring (`0–100`, `Open Belt` / `Balanced` / `Tight / Closed`), plus plosive (`P T K B D G`) and sibilant (`S Z SH ZH CH JH`) load counters for pop-filter and de-esser awareness. |
| **Rhyme & Sound Devices** | End rhyme schemes (`A/B/C/D`, lowercase for slant/assonance, `*` for consonance), **multi-syllable / feminine rhymes** (*static/dramatic*, *measure/treasure*, *motion/ocean*), **identical-word flags**, internal rhymes, stressed-vowel assonance chains, and **phonetic onset alliteration** (*city/silver* `/s/` matches, *city/cat* does not, *knife/night* `/n/` matches!). |
| **Meter & BPM Beat-Grid** | Classifies Iambic, Trochaic, Anapestic, Dactylic, Spondaic, and Mixed/Free verse with classical foot length (*Tetrameter*, *Pentameter*, etc.), weak-word downbeat clash detection, **interactive SVG stress-arc waveform**, and BPM-synced **syllables/bar** groove warnings across 2/4, 3/4, 4/4, 5/4, 6/8, and 7/8 time signatures. |
| **Deterministic Prompt Studio** | Compiles clean, reproducible prompts for **Suno**, **Udio**, **Local TTS/Voiceover** (inline IPA + homograph pronunciation guide), and portable **`voscalp.phonetic-ir/v3` `.json`**. One-click Copy, **Export `.txt`**, **Export BPM-synced `.lrc`**, and **Export `.json`**, plus Web Speech API rhythm auditioning. |

### Built-In Original Demo Presets (Zero Copyrighted Lyrics)
1. **Neon Harbor** (`108 BPM • 4/4 • Pop`) — crisp ABAB hook, open-vowel belt words, and live homographs (`read`, `live`).
2. **Clockwork Cadence** (`94 BPM • 4/4 • Rap Straight`) — multisyllabic rhymes (*static/dramatic*, *measure/treasure*, *motion/ocean*), internal rhymes, and an intentionally overcrowded bar triggering the BPM pocket warning.
3. **Lanterns on the Moor** (`72 BPM • 3/4 Waltz • Ballad`) — sustained legato waltz phrasing, non-rhotic delivery, and `[Whisper]` → `[Belt]` cues.
4. **Brass & Glass** (`126 BPM • 4/4 • Rap Double`) — plosive/sibilant tongue-twister, silent letters (*knight*, *through*, *thought*), and 6 live homographs (*wind*, *tear*, *lead*, *bow*, *bass*, *record*).

---

## Hidden High-Leverage Uses

- **Songwriting & Vocal Coaching**: Flag pinched vowels and tongue-twisting clusters above the *passaggio*, or catch unstressed function words landing on heavy downbeats before booking studio time.
- **Poetry & Rhetoric Scansion Lab**: Instant classroom/slam prosody breakdown (`˘ / ˘ /`), foot brackets, assonance chains, and sound-device mapping.
- **Rap Flow & Pocket Architecture**: Tune syllables-per-bar for straight or double-time pockets and audit multisyllabic internal rhyme chains.
- **Local TTS / Voice-Acting Prep**: Disambiguate homographs and export IPA legends or structured Phonetic IR JSON for Piper, Kokoro, XTTS, or broadcast scripts.
- **Instant Lyric Videos & DAW Markers**: Export BPM-synced `.lrc` files directly from your draft tempo and bar grid.

---

## Quickstart

**Prerequisites:** Node.js 22.6+ (Node 24 recommended for native `node --test` TypeScript execution). **No API keys or `.env` files needed.**

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:3000`. Everything runs locally and offline.

### Verification

```bash
npm run typecheck   # tsc --noEmit (strict mode + verbatimModuleSyntax)
npm run lint        # ESLint 9 flat config across src/ and tests/
npm test            # Node 24 native test runner (tests/phonetics.test.ts)
npm run build       # Production Vite bundle (dist/)
```

Or run the full pipeline in one command:

```bash
npm run check
```

---

## Scientific Notes & Honest Limits

- **Lexicon Scope**: The built-in General American lexicon is intentionally compact and self-contained with zero giant runtime downloads. Out-of-vocabulary words are handled via morphological inflection rules first and a contextual English G2P fallback second — always labeled (`lexicon` / `morphology` / `rule` / `override`) so rule estimates never pretend to be dictionary facts. For 134k+ word coverage, downstream users can merge CMUdict (BSD-style license) into the exported IR pipeline locally.
- **Melisma Score**: Proxies articulatory vowel openness (F1 height) and coda sonority. Actual singing comfort depends heavily on melodic pitch, singer range, breath phrasing, and vowel modification above the *passaggio*.
- **Audio Preview**: Uses the browser's built-in Web Speech API for zero-cost timing checks, not a neural singing synthesizer.

---

## Credits & License

Built & upgraded by **Aaron Blevens (`ablevens76`)** with engineering partnership from **Google Antigravity**.  
Released under the [MIT License](./LICENSE).
