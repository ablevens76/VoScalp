import React, { useMemo, useState } from 'react';
import { getPhonemeChart, LEXICON_SIZE } from '../phonetics/index.ts';

export const ReferenceTab: React.FC = () => {
  const [filter, setFilter] = useState<'all' | 'vowel' | 'consonant'>('all');
  const chart = useMemo(() => getPhonemeChart(), []);
  const visible = chart.filter((p) => filter === 'all' || p.kind === filter);

  return (
    <div className="workspace-full">
      <div className="ref-stack">
        <section className="card">
          <h2 className="card-title">Scientific Foundations &amp; Honest System Limits</h2>
          <p className="card-sub">
            VoScalp v3 replaces v2&rsquo;s mandatory Gemini API wall and stereotyped &ldquo;eye dialect&rdquo;
            prompts with a transparent, deterministic local phonetics workbench.
          </p>
          <div className="scansion-grid">
            <div className="mini-item" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <strong style={{ color: '#34d399' }}>1. Compact Curated Lexicon ({LEXICON_SIZE} words)</strong>
              <span style={{ color: '#b6c4d8' }}>
                Verified General American ARPAbet entries + 24 homographs + inflectional morphology
                (plural/past allomorphy). Unseen words fall back to contextual rule-based G2P and are
                explicitly tagged <span className="source-tag rule">rule</span> so estimates never pose as dictionary facts.
              </span>
            </div>
            <div className="mini-item" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <strong style={{ color: '#38bdf8' }}>2. Articulatory Melisma Heuristic</strong>
              <span style={{ color: '#b6c4d8' }}>
                Vowel openness scores proxy jaw drop / first-formant (F1) space and coda sonority.
                It is a pedagogical songwriting aid — actual acoustic intelligibility also depends on
                melody pitch, singer tessitura, vowel modification above the <em>passaggio</em>, and mix EQ.
              </span>
            </div>
            <div className="mini-item" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <strong style={{ color: '#fbbf24' }}>3. Browser TTS Preview</strong>
              <span style={{ color: '#b6c4d8' }}>
                The Preview button uses the local Web Speech API (zero cloud cost, instant offline check).
                It is not a neural singer — it verifies rhythm, pause punctuation, and rough pronunciation
                before spending generations in Suno, Udio, or a local TTS model.
              </span>
            </div>
            <div className="mini-item" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <strong style={{ color: '#c4b5fd' }}>4. Hidden High-Leverage Uses</strong>
              <span style={{ color: '#b6c4d8' }}>
                Use VoScalp for poetry &amp; rhetoric meter scansion, rap multisyllabic flow architecture,
                homograph prep for voice-acting / local TTS (Piper, Kokoro, XTTS), choir vowel-modification
                planning, and exporting BPM-synced <code>.lrc</code> lyric sheets or structured <code>.json</code> IR.
              </span>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="toolbar-row">
            <div>
              <h2 className="card-title" style={{ marginBottom: '2px' }}>
                ARPAbet ↔ IPA Reference Chart (39 Phonemes)
              </h2>
              <p className="card-sub" style={{ marginBottom: 0 }}>
                Stress markers: <code>0</code> unstressed (<code>AH0 → ə</code>, <code>ER0 → ɚ</code>),{' '}
                <code>1</code> primary (<code>ˈ</code>), <code>2</code> secondary (<code>ˌ</code>).
              </p>
            </div>
            <div className="action-group">
              {(['all', 'vowel', 'consonant'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`btn ${filter === f ? 'btn-primary' : ''}`}
                  onClick={() => setFilter(f)}
                >
                  {f.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="phoneme-table-wrap">
            <table className="phoneme-table">
              <thead>
                <tr>
                  <th>ARPAbet</th>
                  <th>IPA</th>
                  <th>Category</th>
                  <th>Example</th>
                  <th>Openness</th>
                  <th>Sonority</th>
                  <th>Respell</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => (
                  <tr key={p.arpabet}>
                    <td className="mono" style={{ fontWeight: 700, color: '#fbbf24' }}>{p.arpabet}</td>
                    <td className="mono" style={{ color: '#38bdf8' }}>
                      /{p.ipa}{p.ipaUnstressed ? ` ~ ${p.ipaUnstressed}` : ''}/
                    </td>
                    <td style={{ color: '#b6c4d8' }}>{p.category.replace('_', ' ')}</td>
                    <td>{p.example}</td>
                    <td className="mono">{p.kind === 'vowel' ? `${Math.round(p.openness * 100)}%` : '—'}</td>
                    <td className="mono">{Math.round(p.sonority * 100)}%</td>
                    <td className="mono" style={{ color: '#6ee7b7' }}>{p.respell}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
