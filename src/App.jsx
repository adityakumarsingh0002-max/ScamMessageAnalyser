import { useEffect, useRef, useState } from 'react';
import {
  HowItWorksSection,
  SafetyReminderBanner,
  ScamAwarenessSection,
  WhyUseSection,
} from './components/HomepageSections.jsx';
import {
  AlertTriangleIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  HistoryIcon,
  MenuIcon,
  PauseCircleIcon,
  ScanIcon,
  SearchCheckIcon,
  ShieldCheckIcon,
  ShieldLogoIcon,
  SparkleIcon,
  TrashIcon,
} from './components/Icons.jsx';
import { getRiskMeta, RiskGauge } from './components/RiskGauge.jsx';
import {
  buildTailoredSafeActions,
  detectPressureTactics,
  formatCautiousExplanation,
  getCalmHeadline,
  getImmediateActionSummary,
  getVerifyGuidance,
} from './utils/scamGuidance.js';
import {
  buildAudioSummaryText,
  getLanguageConfig,
  isSpeechSupported,
  speakText,
  stopSpeaking,
  SUPPORTED_LANGUAGES,
} from './utils/speechHelper.js';

const API_URL = 'http://127.0.0.1:8000/analyze';
const TRANSLATE_API_URL = 'http://127.0.0.1:8000/translate';
const HISTORY_STORAGE_KEY = 'scam_shield_ai_history_v1';
const MAX_HISTORY_ITEMS = 25;

/**
 * Safely load saved analysis history from browser localStorage.
 * Only non-sensitive message snippets and analysis results are stored.
 */
function loadHistoryFromStorage() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatTimestamp(isoString) {
  try {
    return new Date(isoString).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function App() {
  const [activeNav, setActiveNav] = useState('home');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Analyzer state
  const [message, setMessage] = useState('');
  const [analyzedMessage, setAnalyzedMessage] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedChecklist, setCopiedChecklist] = useState(false);

  // Multilingual & audio helper state
  const [selectedLanguage, setSelectedLanguage] = useState('en');
  const [translations, setTranslations] = useState({});
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationError, setTranslationError] = useState('');
  const [audioStatus, setAudioStatus] = useState('idle'); // 'idle' | 'loading' | 'speaking'
  const [audioError, setAudioError] = useState('');

  const textareaRef = useRef(null);
  const analyzerSectionRef = useRef(null);
  const translationReqRef = useRef(0);

  // History persisted in browser localStorage
  const [history, setHistory] = useState(() => loadHistoryFromStorage());

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [history]);

  // Prime browser voices if supported, and stop any ongoing audio on unmount
  useEffect(() => {
    if (isSpeechSupported()) {
      window.speechSynthesis.getVoices();
    }
    return () => {
      stopSpeaking();
    };
  }, []);

  // Derived summary counters from real local history (no fake numbers)
  const highRiskCount = history.filter(
    (item) => (item.risk_level || '').toLowerCase() === 'high'
  ).length;
  const mediumRiskCount = history.filter(
    (item) => (item.risk_level || '').toLowerCase() === 'medium'
  ).length;
  const lowRiskCount = history.filter(
    (item) => (item.risk_level || '').toLowerCase() === 'low'
  ).length;

  function stopAudio() {
    stopSpeaking();
    setAudioStatus('idle');
  }

  function scrollToSection(sectionId, navKey) {
    setActiveNav(navKey);
    setIsMobileMenuOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function scrollToAnalyzer(focusInput = true) {
    setActiveNav('home');
    setIsMobileMenuOpen(false);
    analyzerSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
    if (focusInput) {
      setTimeout(() => textareaRef.current?.focus(), 350);
    }
  }

  async function requestTranslation(targetLang, englishSource) {
    if (targetLang === 'en') return;

    const reqId = ++translationReqRef.current;
    setIsTranslating(true);
    setTranslationError('');

    try {
      const response = await fetch(TRANSLATE_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          target_language: targetLang,
          immediate_summary: englishSource.immediate_summary,
          explanation: englishSource.explanation,
          warning_signs: englishSource.warning_signs,
          safe_actions: englishSource.safe_actions,
        }),
      });

      const translated = await response.json();
      if (reqId !== translationReqRef.current) return;

      if (!response.ok) {
        setTranslationError(
          translated.detail ||
            'Could not translate right now. Showing the English summary instead.'
        );
        return;
      }

      setTranslations((prev) => ({ ...prev, [targetLang]: translated }));
    } catch {
      if (reqId !== translationReqRef.current) return;
      setTranslationError(
        'Could not reach the backend to translate. Showing the English summary instead.'
      );
    } finally {
      if (reqId === translationReqRef.current) {
        setIsTranslating(false);
      }
    }
  }

  function handleSelectLanguage(langId) {
    stopAudio();
    setAudioError('');
    setTranslationError('');
    setSelectedLanguage(langId);

    if (langId !== 'en' && analysis && !translations[langId]) {
      requestTranslation(langId, {
        immediate_summary: getImmediateActionSummary(
          analysis.risk_level,
          analyzedMessage,
          analysis.warning_signs
        ),
        explanation: formatCautiousExplanation(analysis.explanation),
        warning_signs: analysis.warning_signs || [],
        safe_actions: buildTailoredSafeActions(
          analysis.safe_actions,
          analyzedMessage,
          analysis.warning_signs
        ),
      });
    }
  }

  async function handleAnalyze() {
    if (isLoading) return;

    stopAudio();
    setAudioError('');
    translationReqRef.current += 1;
    setIsTranslating(false);
    setTranslationError('');
    setTranslations({});

    const trimmed = message.trim();
    if (!trimmed) {
      setError('Please paste a suspicious SMS, email, or message before analyzing.');
      setAnalysis(null);
      return;
    }

    setIsLoading(true);
    setError('');
    setAnalysis(null);
    setCopiedChecklist(false);

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: trimmed }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.detail || 'Could not analyze this message.');
        return;
      }

      setAnalyzedMessage(trimmed);
      setAnalysis(data);

      // Save result to localStorage-backed history (never stores keys/credentials)
      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        message: trimmed,
        risk_level: data.risk_level,
        explanation: data.explanation,
        warning_signs: data.warning_signs || [],
        safe_actions: data.safe_actions || [],
        analyzedAt: new Date().toISOString(),
      };

      setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY_ITEMS));

      if (selectedLanguage !== 'en') {
        requestTranslation(selectedLanguage, {
          immediate_summary: getImmediateActionSummary(
            data.risk_level,
            trimmed,
            data.warning_signs
          ),
          explanation: formatCautiousExplanation(data.explanation),
          warning_signs: data.warning_signs || [],
          safe_actions: buildTailoredSafeActions(
            data.safe_actions,
            trimmed,
            data.warning_signs
          ),
        });
      }
    } catch {
      setError(
        'Could not connect to the backend. Please make sure the FastAPI server is running at http://127.0.0.1:8000.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleClear() {
    if (isLoading) return;
    stopAudio();
    translationReqRef.current += 1;
    setIsTranslating(false);
    setTranslationError('');
    setTranslations({});
    setAudioError('');
    setMessage('');
    setAnalyzedMessage('');
    setAnalysis(null);
    setError('');
    setCopiedChecklist(false);
  }

  function handleCheckAnother() {
    handleClear();
    scrollToAnalyzer(true);
  }

  function handleListenToExplanation() {
    if (!analysis || !riskMeta || isTranslating) return;

    if (!isSpeechSupported()) {
      setAudioStatus('idle');
      setAudioError(
        'Audio playback is not supported in this browser. You can still read the safety summary above.'
      );
      return;
    }

    const activeTranslation =
      selectedLanguage !== 'en' ? translations[selectedLanguage] : null;
    const spokenLang = activeTranslation ? selectedLanguage : 'en';

    const summaryToSpeak = buildAudioSummaryText({
      language: spokenLang,
      riskLabel: riskMeta.label,
      immediateSummary: activeTranslation
        ? activeTranslation.immediate_summary
        : immediateSummary,
      explanation: activeTranslation
        ? activeTranslation.explanation
        : formatCautiousExplanation(analysis.explanation),
      verifyGuidance,
      safeActions: activeTranslation
        ? activeTranslation.safe_actions
        : tailoredSafeActions,
    });

    setAudioError('');
    setAudioStatus('loading');

    speakText(summaryToSpeak, spokenLang, {
      onStart: () => setAudioStatus('speaking'),
      onEnd: () => setAudioStatus('idle'),
      onError: (friendlyMessage) => {
        setAudioStatus('idle');
        setAudioError(friendlyMessage);
      },
    });
  }

  async function handleCopyChecklist(verifyAdvice) {
    const checklistText = [
      'Scam Shield AI — Pause. Verify. Protect.',
      '1. PAUSE: You do not need to act right now. Take a moment.',
      `2. VERIFY: ${verifyAdvice}`,
      '3. PROTECT: Do not click links, never share OTPs or passwords, and block or report the sender.',
    ].join('\n');

    try {
      await navigator.clipboard.writeText(checklistText);
      setCopiedChecklist(true);
      setTimeout(() => setCopiedChecklist(false), 2500);
    } catch {
      // Ignore clipboard errors gracefully
    }
  }

  function handleClearHistory() {
    setHistory([]);
    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  function handleLoadHistoryItem(item) {
    stopAudio();
    translationReqRef.current += 1;
    setIsTranslating(false);
    setTranslationError('');
    setTranslations({});
    setAudioError('');
    setMessage(item.message);
    setAnalyzedMessage(item.message);
    const loadedAnalysis = {
      risk_level: item.risk_level,
      explanation: item.explanation,
      warning_signs: item.warning_signs,
      safe_actions: item.safe_actions,
    };
    setAnalysis(loadedAnalysis);
    setError('');
    setCopiedChecklist(false);
    scrollToAnalyzer(false);

    if (selectedLanguage !== 'en') {
      requestTranslation(selectedLanguage, {
        immediate_summary: getImmediateActionSummary(
          loadedAnalysis.risk_level,
          item.message,
          loadedAnalysis.warning_signs
        ),
        explanation: formatCautiousExplanation(loadedAnalysis.explanation),
        warning_signs: loadedAnalysis.warning_signs || [],
        safe_actions: buildTailoredSafeActions(
          loadedAnalysis.safe_actions,
          item.message,
          loadedAnalysis.warning_signs
        ),
      });
    }
  }

  const riskMeta = analysis ? getRiskMeta(analysis.risk_level) : null;
  const pressureTactics = analysis
    ? detectPressureTactics(analysis.warning_signs)
    : [];
  const verifyGuidance = analysis
    ? getVerifyGuidance(analyzedMessage, analysis.warning_signs)
    : '';
  const calmHeadline = analysis
    ? getCalmHeadline(analysis.risk_level, analysis.warning_signs)
    : '';
  const immediateSummary = analysis
    ? getImmediateActionSummary(
        analysis.risk_level,
        analyzedMessage,
        analysis.warning_signs
      )
    : '';
  const tailoredSafeActions = analysis
    ? buildTailoredSafeActions(
        analysis.safe_actions,
        analyzedMessage,
        analysis.warning_signs
      )
    : [];

  const activeTranslation =
    selectedLanguage !== 'en' ? translations[selectedLanguage] : null;
  const activeLangConfig = getLanguageConfig(selectedLanguage);
  const displayedSummary =
    activeTranslation?.immediate_summary || immediateSummary;
  const displayedExplanation = activeTranslation?.explanation
    ? activeTranslation.explanation
    : analysis
      ? formatCautiousExplanation(analysis.explanation)
      : '';
  const displayedWarningSigns =
    activeTranslation?.warning_signs || analysis?.warning_signs || [];
  const displayedSafeActions =
    activeTranslation?.safe_actions || tailoredSafeActions;

  return (
    <div className="site-shell">
      {/* TOP NAVIGATION BAR */}
      <header className="top-navbar">
        <div className="nav-container">
          <button
            type="button"
            className="nav-brand"
            onClick={() => scrollToSection('home-top', 'home')}
          >
            <span className="brand-icon">
              <ShieldLogoIcon size={21} />
            </span>
            <span className="brand-text-wrap">
              <span className="brand-name">Scam Shield AI</span>
              <span className="brand-tag">Text Scam Protection</span>
            </span>
          </button>

          <nav className="desktop-nav" aria-label="Primary navigation">
            <button
              type="button"
              className={`top-nav-link ${activeNav === 'home' ? 'active' : ''}`}
              onClick={() => scrollToSection('home-top', 'home')}
            >
              Home
            </button>
            <button
              type="button"
              className={`top-nav-link ${activeNav === 'how' ? 'active' : ''}`}
              onClick={() => scrollToSection('how-it-works', 'how')}
            >
              How It Works
            </button>
            <button
              type="button"
              className={`top-nav-link ${activeNav === 'awareness' ? 'active' : ''}`}
              onClick={() => scrollToSection('scam-awareness', 'awareness')}
            >
              Scam Awareness
            </button>
            <button
              type="button"
              className={`top-nav-link ${activeNav === 'history' ? 'active' : ''}`}
              onClick={() => scrollToSection('analysis-history', 'history')}
            >
              <span>History</span>
              {history.length > 0 && (
                <span className="nav-count">{history.length}</span>
              )}
            </button>
          </nav>

          <div className="nav-actions">
            <span className={`ai-status-pill ${isLoading ? 'scanning' : ''}`}>
              <span className={`pulse-dot ${isLoading ? 'busy' : ''}`} />
              <span>{isLoading ? 'Analyzing...' : 'Gemini AI Ready'}</span>
            </span>

            <button
              type="button"
              className="btn btn-primary btn-nav-cta"
              onClick={() => scrollToAnalyzer(true)}
            >
              Check a Message
            </button>

            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
            </button>
          </div>
        </div>

        {/* Responsive Mobile Dropdown Menu */}
        {isMobileMenuOpen && (
          <nav className="mobile-nav-drawer" aria-label="Mobile navigation">
            <button
              type="button"
              className="mobile-nav-link"
              onClick={() => scrollToSection('home-top', 'home')}
            >
              Home
            </button>
            <button
              type="button"
              className="mobile-nav-link"
              onClick={() => scrollToSection('how-it-works', 'how')}
            >
              How It Works
            </button>
            <button
              type="button"
              className="mobile-nav-link"
              onClick={() => scrollToSection('scam-awareness', 'awareness')}
            >
              Scam Awareness
            </button>
            <button
              type="button"
              className="mobile-nav-link"
              onClick={() => scrollToSection('analysis-history', 'history')}
            >
              Analysis History {history.length > 0 ? `(${history.length})` : ''}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => scrollToAnalyzer(true)}
            >
              Check a Message Now
            </button>
          </nav>
        )}
      </header>

      <main className="page-container">
        {/* HERO SECTION */}
        <section id="home-top" className="hero-section">
          <div className="hero-badge">
            <SparkleIcon size={15} />
            <span>Free AI Safety Helper for SMS &amp; WhatsApp Messages</span>
          </div>

          <h1 className="hero-title">
            Think Before You Click.{' '}
            <span className="hero-title-accent">Stay Safe from Scams.</span>
          </h1>

          <p className="hero-subtitle">
            Received a suspicious SMS or WhatsApp message? Let AI help you
            understand the warning signs and protect yourself before taking
            action.
          </p>

          <div className="hero-cta-row">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={() => scrollToAnalyzer(true)}
            >
              <ScanIcon size={19} />
              <span>Check a Message Now</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-lg"
              onClick={() => scrollToSection('scam-awareness', 'awareness')}
            >
              Learn About Scams
            </button>
          </div>

          {/* Language Accessibility Strip */}
          <div className="hero-language-bar">
            <span className="hero-lang-label">Available in 3 Languages:</span>
            <div
              className="language-pills"
              role="group"
              aria-label="Choose your preferred language"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  className={`lang-pill ${selectedLanguage === lang.id ? 'active' : ''}`}
                  onClick={() => handleSelectLanguage(lang.id)}
                  aria-pressed={selectedLanguage === lang.id}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* HOW SCAM SHIELD AI WORKS (Immediately below Hero) */}
        <HowItWorksSection />

        {/* EXISTING MESSAGE ANALYZER + RESULTS */}
        <section
          id="message-analyzer"
          ref={analyzerSectionRef}
          className="analyzer-section"
          aria-labelledby="analyzer-heading"
        >
          <div className="panel analyzer-card">
            <div className="panel-header analyzer-header">
              <div>
                <h2 id="analyzer-heading" className="panel-title">
                  Analyze a Suspicious Message
                </h2>
                <p className="panel-subtitle">
                  Paste a suspicious SMS, email or message below.
                </p>
              </div>

              <div className="language-selector-wrap">
                <span className="lang-caption">Language / भाषा / ಭಾಷೆ</span>
                <div
                  className="language-pills"
                  role="group"
                  aria-label="Select explanation language"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      className={`lang-pill ${selectedLanguage === lang.id ? 'active' : ''}`}
                      onClick={() => handleSelectLanguage(lang.id)}
                      aria-pressed={selectedLanguage === lang.id}
                      disabled={isLoading}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="input-wrap">
              <label htmlFor="message-input" className="sr-only">
                Suspicious message text
              </label>
              <textarea
                ref={textareaRef}
                id="message-input"
                className="message-textarea"
                rows={6}
                placeholder="Paste a suspicious SMS, WhatsApp, or email message here (e.g., 'URGENT: Your bank account has been suspended. Verify immediately...')"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                disabled={isLoading}
              />
              <div className="textarea-meta">
                <span className="meta-hint">
                  Never paste passwords, PINs, or private banking credentials.
                </span>
                <span className="char-counter">{message.length} characters</span>
              </div>
            </div>

            <div className="action-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleAnalyze}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    <span>Analyzing Message...</span>
                  </>
                ) : (
                  <>
                    <ScanIcon size={18} />
                    <span>Analyze Message</span>
                  </>
                )}
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleClear}
                disabled={isLoading || (!message && !analysis && !error)}
              >
                Clear
              </button>
            </div>
          </div>

          {/* Loading Card */}
          {isLoading && (
            <div
              className="panel status-panel loading-panel"
              role="status"
              aria-live="polite"
            >
              <span className="spinner spinner-lg" aria-hidden="true" />
              <div>
                <h3 className="status-title">Running AI Threat Scan...</h3>
                <p className="status-desc">
                  Gemini AI is inspecting urgency tactics, impersonation clues,
                  and suspicious patterns.
                </p>
              </div>
            </div>
          )}

          {/* Error Card */}
          {error && (
            <div className="panel status-panel error-panel" role="alert">
              <div className="error-icon">
                <AlertTriangleIcon size={20} />
              </div>
              <div>
                <h3 className="status-title">Analysis Could Not Complete</h3>
                <p className="status-desc">{error}</p>
              </div>
            </div>
          )}

          {/* Analysis Results Card */}
          {analysis && riskMeta && (
            <>
              <div
                className={`panel results-card risk-border-${riskMeta.key}`}
                role="status"
                aria-live="polite"
              >
                <div className="results-top">
                  <div>
                    <span className="results-eyebrow">
                      Text Message Assessment
                    </span>
                    <h3 className="results-title">{calmHeadline}</h3>
                  </div>
                  <span className={`risk-badge risk-badge-${riskMeta.key}`}>
                    {riskMeta.label}
                  </span>
                </div>

                {/* Translation Status or Error */}
                {isTranslating && (
                  <div
                    className="translation-status"
                    role="status"
                    aria-live="polite"
                  >
                    <span className="spinner spinner-audio" aria-hidden="true" />
                    <span>
                      Translating safety guidance into {activeLangConfig.label}
                      ...
                    </span>
                  </div>
                )}

                {translationError && (
                  <p className="translation-error" role="status">
                    {translationError}
                  </p>
                )}

                {/* Plain-English / Translated Immediate Action Summary */}
                <div className={`immediate-banner immediate-${riskMeta.key}`}>
                  <p className="immediate-text">{displayedSummary}</p>
                  <p className="estimate-disclaimer">
                    AI result notice: This is a risk estimate based on text
                    clues—not a guarantee that a message is fraudulent or safe.
                  </p>
                </div>

                {/* Multilingual Audio Scam Helper & Language Switcher */}
                <div className="audio-helper-bar">
                  <div className="audio-top-row">
                    <div className="audio-actions">
                      <button
                        type="button"
                        className="btn btn-audio"
                        onClick={handleListenToExplanation}
                        disabled={audioStatus !== 'idle' || isTranslating}
                        aria-label="Listen to Explanation"
                      >
                        🔊 Listen to Explanation
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={stopAudio}
                        disabled={audioStatus === 'idle'}
                        aria-label="Stop Audio"
                      >
                        Stop Audio
                      </button>
                    </div>

                    <div
                      className="language-pills language-pills-compact"
                      role="group"
                      aria-label="Switch result language"
                    >
                      {SUPPORTED_LANGUAGES.map((lang) => (
                        <button
                          key={lang.id}
                          type="button"
                          className={`lang-pill ${selectedLanguage === lang.id ? 'active' : ''}`}
                          onClick={() => handleSelectLanguage(lang.id)}
                          aria-pressed={selectedLanguage === lang.id}
                        >
                          {lang.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {audioStatus !== 'idle' && (
                    <div
                      className="audio-status"
                      role="status"
                      aria-live="polite"
                    >
                      <span
                        className={
                          audioStatus === 'loading'
                            ? 'spinner spinner-audio'
                            : 'audio-wave'
                        }
                        aria-hidden="true"
                      />
                      <span>
                        {audioStatus === 'loading'
                          ? `Preparing ${activeLangConfig.displayName} audio...`
                          : `Reading ${activeLangConfig.displayName} safety summary aloud (${activeLangConfig.speechLang})...`}
                      </span>
                    </div>
                  )}

                  {audioError && (
                    <p
                      className="audio-error"
                      role="status"
                      aria-live="polite"
                    >
                      {audioError}
                    </p>
                  )}
                </div>

                {/* Risk Score Gauge + Progress Bar */}
                <RiskGauge riskLevel={analysis.risk_level} />

                {/* Explanation */}
                <div className="result-block">
                  <h4 className="block-heading">What This Means</h4>
                  <p className="explanation-text">{displayedExplanation}</p>
                </div>

                {/* Pressure Tactics Highlighted from warning_signs */}
                <div className="tactics-box">
                  <h4 className="block-heading">
                    Pressure Tactics Spotted in Warning Signs
                  </h4>
                  {pressureTactics.length > 0 ? (
                    <div className="tactics-grid">
                      {pressureTactics.map((tactic) => (
                        <div key={tactic.id} className="tactic-chip">
                          <span className="tactic-name">{tactic.label}</span>
                          <span className="tactic-desc">{tactic.summary}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="tactics-empty">
                      No clear urgency, fear, threat, or secrecy hooks were
                      found in the warning signs. Still take a moment to check
                      who sent the message.
                    </p>
                  )}
                </div>

                {/* Warning Signs & Recommended Safe Actions */}
                <div className="two-col-results">
                  <div className="sub-panel warning-panel">
                    <h4 className="block-heading with-icon warning-heading">
                      <AlertTriangleIcon size={17} />
                      <span>Warning Signs</span>
                    </h4>
                    {displayedWarningSigns.length > 0 ? (
                      <ul className="icon-list">
                        {displayedWarningSigns.map((sign, index) => (
                          <li key={index}>
                            <span className="list-icon warning-dot">
                              <AlertTriangleIcon size={15} />
                            </span>
                            <span>{sign}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="empty-subtext">
                        No specific warning signs were flagged.
                      </p>
                    )}
                  </div>

                  <div className="sub-panel safe-panel">
                    <h4 className="block-heading with-icon safe-heading">
                      <ShieldCheckIcon size={17} />
                      <span>Recommended Safe Actions</span>
                    </h4>
                    {displayedSafeActions.length > 0 ? (
                      <ul className="icon-list">
                        {displayedSafeActions.map((action, index) => (
                          <li key={index}>
                            <span className="list-icon safe-dot">
                              <ShieldCheckIcon size={15} />
                            </span>
                            <span>{action}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="empty-subtext">
                        Continue practicing normal digital caution.
                      </p>
                    )}
                  </div>
                </div>

                <details className="raw-json">
                  <summary>View raw JSON response</summary>
                  <pre>{JSON.stringify(analysis, null, 2)}</pre>
                </details>
              </div>

              {/* PAUSE. VERIFY. PROTECT. SECTION */}
              <section className="panel pvp-card" aria-labelledby="pvp-heading">
                <div className="pvp-header">
                  <div>
                    <span className="results-eyebrow">Your Calm Next Steps</span>
                    <h3 id="pvp-heading" className="pvp-title">
                      Pause. Verify. Protect.
                    </h3>
                    <p className="pvp-subtitle">
                      You are in control. Take these three simple steps before
                      you reply or tap anything.
                    </p>
                  </div>
                </div>

                <div className="pvp-grid">
                  <div className="pvp-step pvp-pause">
                    <div className="pvp-step-top">
                      <span className="pvp-step-icon">
                        <PauseCircleIcon size={20} />
                      </span>
                      <span className="pvp-step-tag">Step 1</span>
                    </div>
                    <h4 className="pvp-step-title">PAUSE</h4>
                    <p className="pvp-step-text">
                      You don’t need to act right now. Take a moment.
                    </p>
                    <p className="pvp-step-note">
                      Real banks and services give you time to check safely.
                    </p>
                  </div>

                  <div className="pvp-step pvp-verify">
                    <div className="pvp-step-top">
                      <span className="pvp-step-icon">
                        <SearchCheckIcon size={20} />
                      </span>
                      <span className="pvp-step-tag">Step 2</span>
                    </div>
                    <h4 className="pvp-step-title">VERIFY</h4>
                    <p className="pvp-step-text">{verifyGuidance}</p>
                    <p className="pvp-step-note">
                      Always check on your own using a trusted source.
                    </p>
                  </div>

                  <div className="pvp-step pvp-protect">
                    <div className="pvp-step-top">
                      <span className="pvp-step-icon">
                        <ShieldCheckIcon size={20} />
                      </span>
                      <span className="pvp-step-tag">Step 3</span>
                    </div>
                    <h4 className="pvp-step-title">PROTECT</h4>
                    <ul className="pvp-list">
                      <li>Do not click links or download files.</li>
                      <li>Never share OTPs, PINs, or passwords.</li>
                      <li>Block and report the sender on your phone.</li>
                    </ul>
                  </div>
                </div>

                <div className="pvp-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleCopyChecklist(verifyGuidance)}
                  >
                    {copiedChecklist ? (
                      <>
                        <CheckIcon size={16} />
                        <span>Checklist Copied</span>
                      </>
                    ) : (
                      <>
                        <CopyIcon size={16} />
                        <span>Copy Safe Checklist</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleCheckAnother}
                  >
                    Check Another Message
                  </button>
                </div>
              </section>
            </>
          )}
        </section>

        {/* SAFETY REMINDER BANNER */}
        <SafetyReminderBanner />

        {/* WHY USE SCAM SHIELD AI */}
        <WhyUseSection />

        {/* SCAM AWARENESS */}
        <ScamAwarenessSection onCheckNow={() => scrollToAnalyzer(true)} />

        {/* ANALYSIS HISTORY & SESSION COUNTERS */}
        <section
          id="analysis-history"
          className="panel history-card"
          aria-labelledby="history-heading"
        >
          <div className="panel-header history-header">
            <div>
              <h2 id="history-heading" className="panel-title">
                Analysis History
              </h2>
              <p className="panel-subtitle">
                Previously analyzed messages saved locally in your browser.
              </p>
            </div>

            <div className="history-header-right">
              <div className="mini-counters" aria-label="Scan counters">
                <span className="mini-counter">Total: {history.length}</span>
                <span className="mini-counter counter-high">
                  High: {highRiskCount}
                </span>
                <span className="mini-counter counter-medium">
                  Medium: {mediumRiskCount}
                </span>
                <span className="mini-counter counter-low">
                  Low: {lowRiskCount}
                </span>
              </div>

              {history.length > 0 && (
                <button
                  type="button"
                  className="btn btn-danger-ghost"
                  onClick={handleClearHistory}
                >
                  <TrashIcon size={15} />
                  <span>Clear History</span>
                </button>
              )}
            </div>
          </div>

          {history.length === 0 ? (
            <div className="history-empty">
              <HistoryIcon size={24} />
              <p>
                No messages analyzed yet. Run a check above and your results
                will appear here.
              </p>
            </div>
          ) : (
            <div className="history-list">
              {history.map((item) => {
                const meta = getRiskMeta(item.risk_level);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="history-item"
                    onClick={() => handleLoadHistoryItem(item)}
                  >
                    <div className="history-item-top">
                      <span className={`risk-badge risk-badge-${meta.key}`}>
                        {meta.label}
                      </span>
                      <span className="history-score">
                        Est. {meta.estimatedScore}/100
                      </span>
                      <span className="history-time">
                        {formatTimestamp(item.analyzedAt)}
                      </span>
                    </div>
                    <p className="history-message">{item.message}</p>
                    <p className="history-explanation">
                      {formatCautiousExplanation(item.explanation)}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* FOOTER */}
      <footer className="app-footer">
        <div className="footer-inner">
          <div className="footer-top">
            <div className="footer-about">
              <div className="footer-title-row">
                <span className="brand-icon brand-icon-sm">
                  <ShieldLogoIcon size={17} />
                </span>
                <strong>Scam Shield AI</strong>
              </div>
              <p className="footer-purpose">
                Helping everyday users, families, and rural communities spot
                suspicious SMS and WhatsApp text messages in English, Hindi, and
                Kannada.
              </p>
            </div>

            <nav className="footer-links" aria-label="Footer navigation">
              <button
                type="button"
                className="footer-link"
                onClick={() => scrollToSection('home-top', 'home')}
              >
                Home
              </button>
              <button
                type="button"
                className="footer-link"
                onClick={() => scrollToAnalyzer(true)}
              >
                Message Analyzer
              </button>
              <button
                type="button"
                className="footer-link"
                onClick={() => scrollToSection('how-it-works', 'how')}
              >
                How It Works
              </button>
              <button
                type="button"
                className="footer-link"
                onClick={() => scrollToSection('scam-awareness', 'awareness')}
              >
                Scam Awareness
              </button>
              <button
                type="button"
                className="footer-link"
                onClick={() => scrollToSection('analysis-history', 'history')}
              >
                Analysis History
              </button>
            </nav>
          </div>

          <div className="footer-bottom">
            <span className="footer-brand">
              <SparkleIcon size={15} />
              <span>Powered by Gemini AI</span>
            </span>
            <p className="footer-disclaimer">
              AI-generated results are estimates, not guarantees. Always
              independently verify suspicious messages.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
