import {
  AlertTriangleIcon,
  BriefcaseIcon,
  ClipboardPasteIcon,
  CreditCardIcon,
  GlobeIcon,
  InfoIcon,
  LockShieldIcon,
  PackageIcon,
  ScanIcon,
  ShieldCheckIcon,
  SparkleIcon,
  VolumeIcon,
} from './Icons.jsx';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Paste a suspicious SMS or WhatsApp message.',
    description:
      'Copy the text you received and paste it into the Scam Shield AI checker.',
    icon: ClipboardPasteIcon,
    accent: 'blue',
  },
  {
    step: '02',
    title: 'Gemini AI analyses the message and identifies warning signs.',
    description:
      'AI inspects the text for fake urgency, fear, threats, secrecy, and suspicious links.',
    icon: SparkleIcon,
    accent: 'purple',
  },
  {
    step: '03',
    title: 'Get a risk assessment and practical safety recommendations.',
    description:
      'See the estimated risk level with calm Pause. Verify. Protect. steps in your language.',
    icon: ShieldCheckIcon,
    accent: 'green',
  },
];

const WHY_USE_FEATURES = [
  {
    title: 'AI-powered message analysis',
    description:
      'Spots common phishing clues, urgency traps, and impersonation signals in seconds.',
    icon: SparkleIcon,
  },
  {
    title: 'Simple explanations',
    description:
      'Short, calm sentences written for everyday people—no confusing technical jargon.',
    icon: InfoIcon,
  },
  {
    title: 'Hindi and Kannada support',
    description:
      'Switch easily between English, हिंदी (Hindi), and ಕನ್ನಡ (Kannada) with one tap.',
    icon: GlobeIcon,
  },
  {
    title: 'Audio explanations',
    description:
      'Listen to the safety summary read aloud so users who prefer audio stay protected.',
    icon: VolumeIcon,
  },
  {
    title: 'Practical safety recommendations',
    description:
      'Clear Pause. Verify. Protect. next steps tailored to the message you received.',
    icon: ShieldCheckIcon,
  },
];

const SCAM_TYPES = [
  {
    title: 'Fake KYC & Bank Messages',
    tag: 'Banking Hook',
    description:
      'Texts claiming your bank account, SIM, or UPI will be blocked today unless you tap a link or share an OTP.',
    tip: 'Always check inside your official bank app instead of tapping links.',
    icon: CreditCardIcon,
    tone: 'blue',
  },
  {
    title: 'Digital Arrest & Fake Police Threats',
    tag: 'Fear & Threat Hook',
    description:
      'Messages or calls pretending to be police, customs, or courts threatening arrest unless you pay a fine immediately.',
    tip: 'Real police never demand instant money transfers or secret video calls.',
    icon: AlertTriangleIcon,
    tone: 'red',
  },
  {
    title: 'Courier & Parcel Scams',
    tag: 'Delivery Hook',
    description:
      'Fake delivery alerts saying a package is stuck at customs or needs an urgent small fee to update your address.',
    tip: 'Track parcels only on the courier’s official website or app.',
    icon: PackageIcon,
    tone: 'amber',
  },
  {
    title: 'Fake Job & Investment Offers',
    tag: 'Too-Good-To-Be-True',
    description:
      'Messages promising easy daily income, work-from-home tasks, or guaranteed high crypto and stock profits.',
    tip: 'Never pay a registration fee or deposit money to get a job or prize.',
    icon: BriefcaseIcon,
    tone: 'purple',
  },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="home-section" aria-labelledby="how-heading">
      <div className="section-heading-wrap">
        <span className="section-eyebrow">Simple 3-Step Protection</span>
        <h2 id="how-heading" className="section-title">
          How Scam Shield AI Works
        </h2>
        <p className="section-subtitle">
          No technical skills needed. Check any suspicious text in three quick steps.
        </p>
      </div>

      <div className="how-grid">
        {HOW_IT_WORKS_STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <article key={item.step} className="how-card">
              <div className="how-card-top">
                <div className={`feature-icon-box accent-${item.accent}`}>
                  <Icon size={20} />
                </div>
                <span className="step-pill">Step {item.step}</span>
              </div>
              <h3 className="how-title">{item.title}</h3>
              <p className="how-desc">{item.description}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function WhyUseSection() {
  return (
    <section id="why-scam-shield" className="home-section" aria-labelledby="why-heading">
      <div className="section-heading-wrap">
        <span className="section-eyebrow section-eyebrow-purple">Built for Everyone</span>
        <h2 id="why-heading" className="section-title">
          Why Use Scam Shield AI?
        </h2>
        <p className="section-subtitle">
          Designed especially to help rural users, families, and non-technical readers stay safe online.
        </p>
      </div>

      <div className="why-grid">
        {WHY_USE_FEATURES.map((feature) => {
          const Icon = feature.icon;
          return (
            <article key={feature.title} className="why-card">
              <div className="why-icon">
                <Icon size={19} />
              </div>
              <h3 className="why-title">{feature.title}</h3>
              <p className="why-desc">{feature.description}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function ScamAwarenessSection({ onCheckNow }) {
  return (
    <section id="scam-awareness" className="home-section" aria-labelledby="awareness-heading">
      <div className="section-heading-wrap">
        <span className="section-eyebrow">Scam Awareness</span>
        <h2 id="awareness-heading" className="section-title">
          Common Scams to Watch Out For
        </h2>
        <p className="section-subtitle">
          Recognizing these everyday tricks helps you stop before clicking or paying.
        </p>
      </div>

      <div className="awareness-grid">
        {SCAM_TYPES.map((scam) => {
          const Icon = scam.icon;
          return (
            <article key={scam.title} className={`awareness-card tone-${scam.tone}`}>
              <div className="awareness-top">
                <div className={`awareness-icon tone-icon-${scam.tone}`}>
                  <Icon size={20} />
                </div>
                <span className="awareness-tag">{scam.tag}</span>
              </div>
              <h3 className="awareness-title">{scam.title}</h3>
              <p className="awareness-desc">{scam.description}</p>
              <p className="awareness-tip">
                <strong>Safe habit:</strong> {scam.tip}
              </p>
            </article>
          );
        })}
      </div>

      <div className="awareness-cta">
        <p>Received a message like one of these?</p>
        <button type="button" className="btn btn-primary" onClick={onCheckNow}>
          <ScanIcon size={18} />
          <span>Check a Message Now</span>
        </button>
      </div>
    </section>
  );
}

export function SafetyReminderBanner() {
  return (
    <section className="safety-reminder-card" aria-label="Important safety reminder">
      <div className="safety-reminder-icon">
        <LockShieldIcon size={24} />
      </div>
      <div>
        <span className="safety-reminder-label">Golden Rule to Stay Safe</span>
        <p className="safety-reminder-text">
          Never share your OTP, UPI PIN, bank password or personal banking details with anyone.
        </p>
      </div>
    </section>
  );
}
