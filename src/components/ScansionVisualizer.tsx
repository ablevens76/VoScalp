import React, { useState } from 'react';
import { FEEL_DENSITY_ENVELOPES } from '../phonetics/index.ts';
import type { LyricAnalysis, StressArcPoint } from '../phonetics/types.ts';

interface ScansionVisualizerProps {
  analysis: LyricAnalysis;
}

function buildSmoothCurvePath(points: StressArcPoint[], width: number, height: number): {
  linePath: string;
  areaPath: string;
} {
  if (points.length === 0) return { linePath: '', areaPath: '' };
  const padTop = 34;
  const padBottom = 64;
  const usableH = height - padTop - padBottom;

  const coords = points.map((p) => ({
    x: (p.x / 100) * width,
    y: padTop + (1 - p.y) * usableH,
  }));

  if (coords.length === 1) {
    const c = coords[0];
    return {
      linePath: `M ${c.x - 10} ${c.y} L ${c.x + 10} ${c.y}`,
      areaPath: `M ${c.x - 10} ${height - padBottom} L ${c.x - 10} ${c.y} L ${c.x + 10} ${c.y} L ${c.x + 10} ${height - padBottom} Z`,
    };
  }

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i += 1) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const midX = (prev.x + curr.x) / 2;
    d += ` C ${midX.toFixed(1)} ${prev.y.toFixed(1)}, ${midX.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }

  const baseY = height - padBottom;
  const area = `${d} L ${coords[coords.length - 1].x.toFixed(1)} ${baseY} L ${coords[0].x.toFixed(1)} ${baseY} Z`;
  return { linePath: d, areaPath: area };
}

export const ScansionVisualizer: React.FC<ScansionVisualizerProps> = ({ analysis }) => {
  const lyricLines = analysis.lines.filter((l) => !l.isBlank && !l.isSectionTag);
  const [selectedLyricIdx, setSelectedLyricIdx] = useState(0);

  if (lyricLines.length === 0) {
    return (
      <div className="workspace-full">
        <div className="card">
          <h2 className="card-title">Scansion &amp; Flow Visualizer</h2>
          <p className="card-sub">
            Switch to the Mixing Board and enter lyrics or pick a demo preset to inspect stress arcs,
            metrical feet, BPM syllable density, rhymes, and phonetic alliteration.
          </p>
        </div>
      </div>
    );
  }

  const safeIdx = Math.min(selectedLyricIdx, lyricLines.length - 1);
  const activeLine = lyricLines[safeIdx];
  const env = FEEL_DENSITY_ENVELOPES[analysis.config.feel];
  const maxBarSps = Math.max(env.hardMaxSps * 1.25, ...lyricLines.map((l) => l.density.syllablesPerSecond), 6);
  const totalBeats = analysis.config.beatsPerBar * analysis.config.barsPerLine;

  const svgWidth = 860;
  const svgHeight = 260;
  const { linePath, areaPath } = buildSmoothCurvePath(activeLine.stressArc, svgWidth, svgHeight);
  const padTop = 34;
  const padBottom = 64;
  const usableH = svgHeight - padTop - padBottom;

  return (
    <div className="workspace-full">
      <div className="viz-stack">
        {/* Stress-Arc Scope */}
        <section className="card">
          <h2 className="card-title">Interactive Stress-Arc &amp; Beat-Grid Scansion</h2>
          <p className="card-sub">
            Select any line to inspect its prosodic stress wave (˘ unstressed, / primary, \ secondary),
            vowel openness height, and musical beat alignment ({analysis.config.bpm} BPM,{' '}
            {analysis.config.beatsPerBar}/4, {analysis.config.barsPerLine} bar
            {analysis.config.barsPerLine === 1 ? '' : 's'}/line).
          </p>

          <div className="line-selector-pills" role="tablist" aria-label="Select lyric line to visualize">
            {lyricLines.map((ln, idx) => (
              <button
                key={`pill-${ln.lineIndex}`}
                type="button"
                role="tab"
                aria-selected={idx === safeIdx}
                className={`line-pill ${idx === safeIdx ? 'active' : ''}`}
                onClick={() => setSelectedLyricIdx(idx)}
              >
                L{idx + 1} • {ln.syllableCount}s • {ln.rhyme.schemeLetter}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
            <span className="badge badge-amber">{activeLine.meter.fullLabel}</span>
            <span className="badge badge-cyan">
              Confidence: {Math.round(activeLine.meter.confidence * 100)}%
            </span>
            <span className="badge badge-emerald">
              Melisma: {activeLine.melismaScore}/100 ({activeLine.beltSuitability})
            </span>
            <span className="badge badge-violet">
              Marks: {activeLine.meter.scansionMarks}
            </span>
            {activeLine.meter.downbeatClashes.length > 0 && (
              <span className="badge badge-coral">
                {activeLine.meter.downbeatClashes.length} weak-word downbeat clash
                {activeLine.meter.downbeatClashes.length === 1 ? '' : 'es'}
              </span>
            )}
          </div>

          <div className="scope-wrap">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              width="100%"
              height="auto"
              role="img"
              aria-label={`Stress arc graph for line ${safeIdx + 1}: ${activeLine.rawText}`}
            >
              <defs>
                <linearGradient id="voscalpLineGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="45%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#fb7185" />
                </linearGradient>
                <linearGradient id="voscalpAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#090e18" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Beat grid verticals */}
              {Array.from({ length: Math.ceil(totalBeats) }, (_, b) => {
                const bx = (svgWidth * 0.04) + (b / totalBeats) * (svgWidth * 0.92);
                const isBarStart = b % analysis.config.beatsPerBar === 0;
                return (
                  <g key={`beat-${b}`}>
                    <line
                      x1={bx}
                      y1={padTop - 10}
                      x2={bx}
                      y2={svgHeight - padBottom}
                      stroke={isBarStart ? '#3b4e70' : '#1b263b'}
                      strokeWidth={isBarStart ? 1.6 : 1}
                      strokeDasharray={isBarStart ? undefined : '3 5'}
                    />
                    <text
                      x={bx + 4}
                      y={20}
                      fill={isBarStart ? '#93c5fd' : '#64748b'}
                      fontSize="10"
                      fontFamily="ui-monospace, Menlo, monospace"
                    >
                      B{b + 1}
                    </text>
                  </g>
                );
              })}

              {/* Baseline */}
              <line
                x1={svgWidth * 0.03}
                y1={svgHeight - padBottom}
                x2={svgWidth * 0.97}
                y2={svgHeight - padBottom}
                stroke="#2b3c58"
                strokeWidth={1.2}
              />

              {/* Stress contour */}
              {areaPath && <path d={areaPath} fill="url(#voscalpAreaGrad)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="url(#voscalpLineGrad)"
                  strokeWidth={3.2}
                  strokeLinecap="round"
                />
              )}

              {/* Syllable nodes & labels */}
              {activeLine.stressArc.map((pt) => {
                const cx = (pt.x / 100) * svgWidth;
                const cy = padTop + (1 - pt.y) * usableH;
                const fill =
                  pt.stress === 1 ? '#f59e0b' : pt.stress === 2 ? '#a78bfa' : '#38bdf8';
                const radius = pt.stress === 1 ? 6 : pt.stress === 2 ? 4.8 : 3.6;
                const mark = pt.stress === 1 ? '/' : pt.stress === 2 ? '\\' : '˘';
                const isFootStart = activeLine.meter.footBoundaries.includes(pt.index);
                const isClash = activeLine.meter.downbeatClashes.includes(pt.index);

                return (
                  <g key={`pt-${pt.index}`}>
                    {isFootStart && pt.index > 0 && (
                      <line
                        x1={cx - 12}
                        y1={svgHeight - padBottom + 4}
                        x2={cx - 12}
                        y2={svgHeight - 16}
                        stroke="#475569"
                        strokeWidth={1}
                        strokeDasharray="2 2"
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isClash ? radius + 3 : radius}
                      fill={isClash ? '#fb7185' : fill}
                      stroke="#090e18"
                      strokeWidth={1.8}
                    >
                      <title>
                        {pt.word} [{pt.ipa}] • stress={pt.stress} • openness={Math.round(pt.openness * 100)}% • beat≈{pt.beatPosition}
                      </title>
                    </circle>
                    <text
                      x={cx}
                      y={svgHeight - padBottom + 18}
                      textAnchor="middle"
                      fill={isClash ? '#fda4af' : pt.stress === 1 ? '#fcd34d' : '#94a3b8'}
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="ui-monospace, Menlo, monospace"
                    >
                      {mark}
                    </text>
                    <text
                      x={cx}
                      y={svgHeight - padBottom + 36}
                      textAnchor="middle"
                      fill="#e2e8f0"
                      fontSize="10.5"
                      fontFamily="ui-monospace, Menlo, monospace"
                    >
                      {pt.syllableLabel.length > 7
                        ? `${pt.syllableLabel.slice(0, 6)}…`
                        : pt.syllableLabel}
                    </text>
                    <text
                      x={cx}
                      y={svgHeight - padBottom + 51}
                      textAnchor="middle"
                      fill="#64748b"
                      fontSize="9"
                      fontFamily="ui-monospace, Menlo, monospace"
                    >
                      {Math.round(pt.openness * 100)}%
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <p style={{ margin: '8px 0 0', fontSize: '0.72rem', color: '#8496b0' }}>
            Active line: <strong style={{ color: '#f1f5f9' }}>{activeLine.rawText}</strong> • Bottom row shows articulatory vowel openness (F1 proxy).
          </p>
        </section>

        {/* BPM Density Bar Chart */}
        <section className="card">
          <h2 className="card-title">BPM Syllable-Density Groove Chart ({env.label})</h2>
          <p className="card-sub">
            Green shaded band shows the comfortable pocket ({env.minSps}–{env.maxSps} syl/s). Bars pushing past {env.hardMaxSps} syl/s risk rushing or slurring on Suno/Udio and live vocals.
            Line-to-line syllable consistency CV: <strong className="mono">{analysis.summary.syllableConsistencyCv}</strong>.
          </p>

          <div className="density-bars">
            {lyricLines.map((ln, idx) => {
              const widthPct = Math.min(100, (ln.density.syllablesPerSecond / maxBarSps) * 100);
              const bandLeft = Math.min(100, (env.minSps / maxBarSps) * 100);
              const bandWidth = Math.max(4, Math.min(100 - bandLeft, ((env.maxSps - env.minSps) / maxBarSps) * 100));
              const fillColor =
                ln.density.status === 'overcrowded'
                  ? '#fb7185'
                  : ln.density.status === 'tight'
                    ? '#f59e0b'
                    : ln.density.status === 'sparse'
                      ? '#38bdf8'
                      : '#34d399';

              return (
                <div key={`den-${ln.lineIndex}`} className="density-row">
                  <span className="mono" style={{ color: '#8496b0' }}>L{idx + 1}</span>
                  <span className="density-text" title={ln.rawText}>{ln.rawText}</span>
                  <div className="density-track" title={`${ln.syllableCount} syl • ${ln.density.syllablesPerSecond} syl/s • ${ln.density.syllablesPerBeat} syl/beat`}>
                    <div
                      className="density-target-band"
                      style={{ left: `${bandLeft}%`, width: `${bandWidth}%` }}
                    />
                    <div
                      className="density-bar-fill"
                      style={{ width: `${widthPct}%`, background: fillColor }}
                    />
                  </div>
                  <span className="mono" style={{ textAlign: 'right', color: '#cbd5e1' }}>
                    {ln.syllableCount}s ({ln.density.syllablesPerSecond}/s)
                  </span>
                  <span className="density-badge-col" style={{ textAlign: 'right' }}>
                    <span
                      className={`badge ${
                        ln.density.status === 'overcrowded'
                          ? 'badge-coral'
                          : ln.density.status === 'tight'
                            ? 'badge-amber'
                            : ln.density.status === 'sparse'
                              ? 'badge-cyan'
                              : 'badge-emerald'
                      }`}
                    >
                      {ln.density.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Rhyme, Internal Rhyme, Alliteration & Assonance Panels */}
        <div className="scansion-grid">
          <section className="card">
            <h3 className="card-title">Internal Rhymes</h3>
            <p className="card-sub">Matching stressed vowel + coda inside or across adjacent lines.</p>
            {analysis.internalRhymes.length === 0 ? (
              <p style={{ fontSize: '0.78rem', color: '#8496b0' }}>No internal rhymes detected yet.</p>
            ) : (
              <ul className="mini-list">
                {analysis.internalRhymes.slice(0, 12).map((m) => (
                  <li key={m.group} className="mini-item">
                    <span className="badge badge-violet">{m.group}</span>
                    <span style={{ flex: 1, color: '#e2e8f0' }}>
                      {m.words.map((w) => w.text).join(' • ')}
                    </span>
                    <span className="mono" style={{ color: '#8496b0', fontSize: '0.68rem' }}>
                      {m.tail}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <h3 className="card-title">Phonetic Onset Alliteration</h3>
            <p className="card-sub">True consonant sound match (e.g., <em>city/silver</em> /s/, <em>knife/night</em> /n/).</p>
            {analysis.alliterationRuns.length === 0 ? (
              <p style={{ fontSize: '0.78rem', color: '#8496b0' }}>No alliteration clusters detected.</p>
            ) : (
              <ul className="mini-list">
                {analysis.alliterationRuns.slice(0, 12).map((run, idx) => (
                  <li key={`al-${run.lineIndex}-${idx}`} className="mini-item">
                    <span className="badge badge-cyan">/{run.ipa}/</span>
                    <span style={{ flex: 1, color: '#e2e8f0' }}>{run.words.join(' · ')}</span>
                    <span className="mono" style={{ color: '#8496b0', fontSize: '0.68rem' }}>
                      line {run.lineIndex + 1}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <h3 className="card-title">Assonance Vowel Chains</h3>
            <p className="card-sub">Repeated stressed vowel nuclei driving hook cohesion &amp; warmth.</p>
            {lyricLines.every((l) => l.assonanceChains.length === 0) ? (
              <p style={{ fontSize: '0.78rem', color: '#8496b0' }}>No stressed vowel chains detected.</p>
            ) : (
              <ul className="mini-list">
                {lyricLines
                  .flatMap((l) =>
                    l.assonanceChains.slice(0, 2).map((c) => ({ ...c, lyricNum: l.lyricLineIndex + 1 })),
                  )
                  .slice(0, 12)
                  .map((chain, idx) => (
                    <li key={`as-${chain.lineIndex}-${chain.vowel}-${idx}`} className="mini-item">
                      <span className="badge badge-amber">/{chain.ipa}/ ×{chain.count}</span>
                      <span style={{ flex: 1, color: '#e2e8f0' }}>{chain.words.join(', ')}</span>
                      <span className="mono" style={{ color: '#8496b0', fontSize: '0.68rem' }}>
                        L{chain.lyricNum}
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
