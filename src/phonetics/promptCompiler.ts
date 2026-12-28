import type {
  AnalyzedLine,
  AnalyzedWord,
  ExportFormat,
  LyricAnalysis,
  RespellMode,
  SpacingStyle,
} from './types.ts';

export interface CompileOptions {
  format: ExportFormat;
  respellMode: RespellMode;
  spacingStyle: SpacingStyle;
  includeStyleHeader: boolean;
  includeDeliveryTags: boolean;
  includeHomographLegend: boolean;
  includePhoneticNotes: boolean;
}

export const DELIVERY_TAG_OPTIONS = [
  { label: 'None', value: '' },
  { label: '[Belt]', value: '[Belt]' },
  { label: '[Whisper]', value: '[Whisper]' },
  { label: '[Falsetto]', value: '[Falsetto]' },
  { label: '[Legato]', value: '[Legato]' },
  { label: '[Staccato]', value: '[Staccato]' },
  { label: '[Rap Flow]', value: '[Rap Flow]' },
  { label: '[Spoken]', value: '[Spoken]' },
  { label: '[Breathy]', value: '[Breathy]' },
  { label: '[Harmonized]', value: '[Harmonized]' },
  { label: '[Ad-lib]', value: '[Ad-lib]' },
] as const;

export const SECTION_TAG_OPTIONS = [
  '[Intro]',
  '[Verse 1]',
  '[Pre-Chorus]',
  '[Chorus]',
  '[Verse 2]',
  '[Bridge]',
  '[Rap Verse]',
  '[Drop]',
  '[Outro]',
] as const;

function formatPause(count: number, style: SpacingStyle): string {
  if (count <= 0) return '';
  switch (style) {
    case 'hyphen':
      return ` ${'-'.repeat(count)}`;
    case 'underscore':
      return ` ${'_'.repeat(count)}`;
    case 'dot':
      return ` ${'.'.repeat(count * 2)}`;
    case 'comma':
      return ','.repeat(count);
  }
}

function renderWordText(
  word: AnalyzedWord,
  respellMode: RespellMode,
  spacingStyle: SpacingStyle,
): string {
  let token = word.raw;

  const shouldRespell =
    respellMode === 'all' ||
    (respellMode === 'smart' &&
      (word.source === 'override' ||
        word.source === 'rule' ||
        word.isHomograph ||
        word.emphasizeStress));

  if (shouldRespell) {
    const core = word.respelling || word.normalized;
    token = `${word.leadingPunct}${core}${word.trailingPunct}`;
  }

  if (word.emphasizeStress && respellMode === 'original') {
    token = token.toUpperCase();
  } else if (word.emphasizeStress && shouldRespell && !/[A-Z]/u.test(token)) {
    token = token.toUpperCase();
  }

  const pauseSuffix = formatPause(word.pauseUnits, spacingStyle);
  return `${token}${pauseSuffix}`;
}

function buildStyleHeaderLines(analysis: LyricAnalysis, format: ExportFormat): string[] {
  const { bpm, beatsPerBar, musicalKey, styleTags, vocalPersona, feel } = analysis.config;
  const header: string[] = [];

  if (format === 'suno') {
    if (styleTags.trim()) header.push(`[Style: ${styleTags.trim()}]`);
    header.push(`[Tempo: ${bpm} BPM, ${beatsPerBar}/4]`);
    if (musicalKey.trim()) header.push(`[Key: ${musicalKey.trim()}]`);
    if (vocalPersona.trim()) header.push(`[Vocal: ${vocalPersona.trim()}]`);
    header.push('');
  } else if (format === 'udio') {
    const tags = [
      styleTags.trim(),
      `${bpm} bpm`,
      `${beatsPerBar}/4`,
      musicalKey.trim(),
      vocalPersona.trim(),
      feel.replace('_', ' '),
    ].filter(Boolean);
    header.push(`Prompt Tags: ${tags.join(', ')}`);
    header.push('');
  } else if (format === 'tts') {
    header.push(`# VoScalp TTS / Voiceover Script — ${bpm} BPM (${beatsPerBar}/4)`);
    if (vocalPersona.trim()) header.push(`# Voice Direction: ${vocalPersona.trim()}`);
    header.push('');
  }

  return header;
}

function formatLrcTimestamp(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const minutes = Math.floor(clamped / 60);
  const seconds = Math.floor(clamped % 60);
  const centis = Math.floor((clamped - Math.floor(clamped)) * 100);
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const cc = String(centis).padStart(2, '0');
  return `[${mm}:${ss}.${cc}]`;
}

/** Compiles analyzed lyrics into Suno, Udio, TTS/IPA, or JSON Phonetic IR format. */
export function compilePrompt(analysis: LyricAnalysis, options: CompileOptions): string {
  if (options.format === 'ir_json') {
    return buildPhoneticIrJson(analysis);
  }

  const out: string[] = [];
  if (options.includeStyleHeader) {
    out.push(...buildStyleHeaderLines(analysis, options.format));
  }

  const effectiveSpacing: SpacingStyle =
    options.format === 'udio' && options.spacingStyle === 'hyphen'
      ? 'dot'
      : options.spacingStyle;

  for (const line of analysis.lines) {
    if (line.isBlank) {
      out.push('');
      continue;
    }

    if (line.isSectionTag) {
      out.push(line.rawText.trim());
      if (options.includeDeliveryTags && line.deliveryHint) {
        out.push(line.deliveryHint);
      }
      continue;
    }

    const lineDelivery = analysis.config.lineDeliveryTags?.[line.lineIndex];
    if (options.includeDeliveryTags && lineDelivery) {
      out.push(lineDelivery);
    }

    const rendered = line.words
      .map((w) => renderWordText(w, options.respellMode, effectiveSpacing))
      .join(' ')
      .replace(/\s+([,.;:!?])/gu, '$1')
      .trim();

    if (options.format === 'tts' && options.includePhoneticNotes) {
      out.push(`${rendered}`);
      out.push(`  / ${line.ipa} /`);
    } else if (options.includePhoneticNotes && options.format !== 'tts') {
      out.push(
        `${rendered}   // ${line.syllableCount} syl | ${line.rhyme.schemeLetter} | ${line.density.syllablesPerSecond} syl/s`,
      );
    } else {
      out.push(rendered);
    }
  }

  if (options.includeHomographLegend && analysis.homographs.length > 0) {
    out.push('');
    const seen = new Set<string>();
    const legendLines: string[] = [];
    for (const h of analysis.homographs) {
      if (seen.has(h.word.toLowerCase())) continue;
      seen.add(h.word.toLowerCase());
      const chosen = h.options[h.selectedIndex];
      if (!chosen) continue;
      legendLines.push(
        `  - "${h.word}": ${chosen.label} [${chosen.arpabet.join(' ')}] (${chosen.gloss})`,
      );
    }
    if (legendLines.length > 0) {
      const prefix = options.format === 'tts' ? '# Pronunciation Guide:' : '// Pronunciation Cues (remove before pasting if generator reads comments):';
      out.push(prefix);
      out.push(...legendLines);
    }
  }

  return out.join('\n').trim();
}

/** Generates a BPM-synced `.lrc` lyric file ready for media players, karaoke, or DAW import. */
export function compileLrc(analysis: LyricAnalysis): string {
  const header = [
    '[ti:VoScalp Draft]',
    '[ar:Aaron Blevens / VoScalp]',
    `[al:BPM ${analysis.config.bpm} ${analysis.config.beatsPerBar}/4]`,
    '[by:VoScalp v3 Offline Workbench]',
    '',
  ];

  const body: string[] = [];
  for (const line of analysis.lines) {
    if (line.isBlank) continue;
    const stamp = formatLrcTimestamp(line.startTimeSeconds);
    if (line.isSectionTag) {
      body.push(`${stamp}${line.rawText.trim()}`);
      continue;
    }
    const lyric = line.words.map((w) => w.raw).join(' ');
    body.push(`${stamp}${lyric}`);
  }

  return [...header, ...body].join('\n').trim();
}

/** Builds a clean, portable JSON Phonetic Intermediate Representation (IR). */
export function buildPhoneticIrJson(analysis: LyricAnalysis): string {
  const payload = {
    schema: 'voscalp.phonetic-ir/v3',
    generatedOffline: true,
    config: analysis.config,
    summary: analysis.summary,
    homographs: analysis.homographs.map((h) => ({
      word: h.word,
      lineIndex: h.lineIndex,
      selectedSense: h.options[h.selectedIndex]?.label ?? '',
      selectedArpabet: h.options[h.selectedIndex]?.arpabet ?? [],
    })),
    lines: analysis.lines
      .filter((l: AnalyzedLine) => !l.isBlank)
      .map((l: AnalyzedLine) => ({
        lineIndex: l.lineIndex,
        lyricLineIndex: l.lyricLineIndex,
        rawText: l.rawText,
        isSectionTag: l.isSectionTag,
        startTimeSeconds: l.startTimeSeconds,
        durationSeconds: l.durationSeconds,
        syllableCount: l.syllableCount,
        ipa: l.ipa,
        arpabet: l.arpabet,
        melismaScore: l.melismaScore,
        beltSuitability: l.beltSuitability,
        rhyme: l.rhyme,
        meter: {
          fullLabel: l.meter.fullLabel,
          scansionMarks: l.meter.scansionMarks,
          confidence: l.meter.confidence,
          downbeatClashes: l.meter.downbeatClashes,
        },
        density: l.density,
        words: l.words.map((w) => ({
          raw: w.raw,
          normalized: w.normalized,
          arpabet: w.arpabet,
          ipa: w.ipa,
          respelling: w.respelling,
          source: w.source,
          syllableCount: w.syllableCount,
          melismaScore: w.melismaScore,
          isHomograph: w.isHomograph,
          emphasizeStress: w.emphasizeStress,
          pauseUnits: w.pauseUnits,
        })),
      })),
  };

  return JSON.stringify(payload, null, 2);
}

/** Triggers a safe client-side file download (zero external dependencies). */
export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
