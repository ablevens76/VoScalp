import React from 'react';

export type StudioTab = 'workbench' | 'scansion' | 'compiler' | 'reference';

interface HeaderProps {
  activeTab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
  lexiconSize: number;
}

const TABS: Array<{ id: StudioTab; label: string }> = [
  { id: 'workbench', label: 'Mixing Board' },
  { id: 'scansion', label: 'Scansion & Flow' },
  { id: 'compiler', label: 'Prompt Studio' },
  { id: 'reference', label: 'IPA & Limits' },
];

export const Header: React.FC<HeaderProps> = ({ activeTab, onTabChange, lexiconSize }) => {
  return (
    <header className="studio-header">
      <div className="brand">
        <img
          src="./favicon.svg"
          alt="VoScalp logo"
          className="brand-mark"
          width={30}
          height={30}
        />
        <h1 className="brand-title">
          VoScalp <span className="brand-version">v3.0</span>
        </h1>
        <span className="brand-ipa" title="IPA transcription of VoScalp">
          /ˈvoʊ.skælp/
        </span>
      </div>

      <nav className="studio-nav" aria-label="Primary studio views">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`nav-tab ${activeTab === tab.id ? 'active' : ''}`}
            aria-current={activeTab === tab.id ? 'page' : undefined}
            onClick={() => onTabChange(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="header-status">
        <span
          className="offline-pill"
          title={`Local deterministic G2P engine (${lexiconSize} lexicon entries) — zero API key or cloud required`}
        >
          <span className="offline-dot" aria-hidden="true" />
          OFFLINE • {lexiconSize} LEX
        </span>
      </div>
    </header>
  );
};
