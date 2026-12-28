import React from 'react';
import { DEMO_PRESETS, FEEL_DENSITY_ENVELOPES } from '../phonetics/index.ts';
import type {
  AnalysisConfig,
  AnalysisSummary,
  DemoPreset,
  PhonologyProfile,
  VocalFeel,
} from '../phonetics/types.ts';

interface LyricInputPanelProps {
  lyrics: string;
  onLyricsChange: (text: string) => void;
  config: AnalysisConfig;
  onConfigChange: (next: Partial<AnalysisConfig>) => void;
  activePresetId: string | null;
  onSelectPreset: (preset: DemoPreset) => void;
  onResetEdits: () => void;
  hasEdits: boolean;
  summary: AnalysisSummary;
}

const PHONOLOGY_OPTIONS: Array<{ value: PhonologyProfile; label: string }> = [
  { value: 'standard', label: 'General American (Rhotic)' },
  { value: 'non_rhotic', label: 'Non-Rhotic Broadcast (RP-adj.)' },
  { value: 'casual_sung', label: 'Casual Sung Legato (-in’)' },
  { value: 'crisp_diction', label: 'Crisp Choral Diction' },
];

export const LyricInputPanel: React.FC<LyricInputPanelProps> = ({
  lyrics,
  onLyricsChange,
  config,
  onConfigChange,
  activePresetId,
  onSelectPreset,
  onResetEdits,
  hasEdits,
  summary,
}) => {
  return (
    <aside className="left-rail" aria-label="Lyric input and groove controls">
      <div className="rail-scroll">
        {/* Demo Presets */}
        <section className="rail-section">
          <div className="section-heading">
            <span>Demo Lab (Original)</span>
            <span className="mono" style={{ fontSize: '0.6rem', color: '#6ee7b7' }}>
              ZERO ©
            </span>
          </div>
          <div className="preset-grid">
            {DEMO_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`preset-btn ${activePresetId === preset.id ? 'active' : ''}`}
                onClick={() => onSelectPreset(preset)}
                title={preset.description}
              >
                <span className="preset-title">{preset.title}</span>
                <span className="preset-sub">{preset.subtitle}</span>
              </button>
            ))}
          </div>
        </section>

        <hr className="divider" />

        {/* Lyrics Textarea */}
        <section className="rail-section">
          <div className="section-heading">
            <label htmlFor="lyrics-editor">1. Lyrics (Live G2P)</label>
            <span className="mono" style={{ fontSize: '0.62rem' }}>
              [Section] aware
            </span>
          </div>
          <textarea
            id="lyrics-editor"
            className="lyric-textarea"
            value={lyrics}
            onChange={(e) => onLyricsChange(e.target.value)}
            placeholder={'[Verse 1]\nType or paste lyrics here...\n\n[Chorus]\nEvery word analyzes offline in real time.'}
            spellCheck={false}
          />
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ flex: 1 }}
              onClick={onResetEdits}
              disabled={!hasEdits}
            >
              Reset Word Edits
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => onLyricsChange('')}
              disabled={!lyrics.trim()}
            >
              Clear
            </button>
          </div>
        </section>

        <hr className="divider" />

        {/* Tempo & Groove Grid */}
        <section className="rail-section">
          <div className="section-heading">
            <span>2. Beat-Grid &amp; Pocket</span>
          </div>

          <div className="field">
            <label htmlFor="bpm-range" className="field-label">
              Tempo (BPM)
            </label>
            <div className="range-row">
              <input
                id="bpm-range"
                type="range"
                min={50}
                max={200}
                step={1}
                value={config.bpm}
                onChange={(e) => onConfigChange({ bpm: Number(e.target.value) })}
                className="range-input"
              />
              <span className="bpm-readout">{config.bpm} BPM</span>
            </div>
          </div>

          <div className="control-grid-2">
            <div className="field">
              <label htmlFor="time-sig" className="field-label">
                Time Sig
              </label>
              <select
                id="time-sig"
                className="select"
                value={config.beatsPerBar}
                onChange={(e) => onConfigChange({ beatsPerBar: Number(e.target.value) })}
              >
                <option value={2}>2/4 (March)</option>
                <option value={3}>3/4 (Waltz)</option>
                <option value={4}>4/4 (Standard)</option>
                <option value={5}>5/4 (Odd)</option>
                <option value={6}>6/8 (Compound)</option>
                <option value={7}>7/8 (Prog)</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="bars-per-line" className="field-label">
                Bars / Line
              </label>
              <select
                id="bars-per-line"
                className="select"
                value={config.barsPerLine}
                onChange={(e) => onConfigChange({ barsPerLine: Number(e.target.value) })}
              >
                <option value={0.5}>0.5 bar</option>
                <option value={1}>1 bar</option>
                <option value={2}>2 bars</option>
                <option value={4}>4 bars</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="vocal-feel" className="field-label">
              Performance Feel (Density Target)
            </label>
            <select
              id="vocal-feel"
              className="select"
              value={config.feel}
              onChange={(e) => onConfigChange({ feel: e.target.value as VocalFeel })}
            >
              {(Object.entries(FEEL_DENSITY_ENVELOPES) as Array<[VocalFeel, { label: string; minSps: number; maxSps: number }]>).map(
                ([feelKey, env]) => (
                  <option key={feelKey} value={feelKey}>
                    {env.label} ({env.minSps}–{env.maxSps} syl/s)
                  </option>
                ),
              )}
            </select>
          </div>
        </section>

        <hr className="divider" />

        {/* Phonology & Style Profile */}
        <section className="rail-section">
          <div className="section-heading">
            <span>3. Phonology &amp; Voice</span>
          </div>

          <div className="field">
            <label htmlFor="phonology-select" className="field-label">
              Phonological Delivery
            </label>
            <select
              id="phonology-select"
              className="select"
              value={config.phonology}
              onChange={(e) => onConfigChange({ phonology: e.target.value as PhonologyProfile })}
            >
              {PHONOLOGY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="musical-key" className="field-label">
              Key Signature
            </label>
            <input
              id="musical-key"
              type="text"
              className="input"
              value={config.musicalKey}
              onChange={(e) => onConfigChange({ musicalKey: e.target.value })}
              placeholder="e.g. A minor, F major"
            />
          </div>

          <div className="field">
            <label htmlFor="style-tags" className="field-label">
              Production Style Tags
            </label>
            <input
              id="style-tags"
              type="text"
              className="input"
              value={config.styleTags}
              onChange={(e) => onConfigChange({ styleTags: e.target.value })}
              placeholder="indie synth pop, warm bass..."
            />
          </div>

          <div className="field">
            <label htmlFor="vocal-persona" className="field-label">
              Vocal Direction / Timbre
            </label>
            <input
              id="vocal-persona"
              type="text"
              className="input"
              value={config.vocalPersona}
              onChange={(e) => onConfigChange({ vocalPersona: e.target.value })}
              placeholder="clear tenor, breathy verse..."
            />
          </div>
        </section>
      </div>

      <div className="rail-footer">
        <span>{summary.totalWords} WORDS • {summary.totalSyllables} SYL</span>
        <span>~{summary.estimatedDurationSeconds}s</span>
      </div>
    </aside>
  );
};
