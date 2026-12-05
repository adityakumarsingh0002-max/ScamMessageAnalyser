/**
 * Visualizes an estimated 0-100 risk indicator derived from Gemini's risk category.
 */
export function getRiskMeta(riskLevel) {
  const normalized = (riskLevel || '').toLowerCase();

  if (normalized === 'high') {
    return {
      key: 'high',
      label: 'High Risk',
      estimatedScore: 88,
      description: 'Estimated indicator derived from High risk category',
    };
  }

  if (normalized === 'medium') {
    return {
      key: 'medium',
      label: 'Medium Risk',
      estimatedScore: 55,
      description: 'Estimated indicator derived from Medium risk category',
    };
  }

  return {
    key: 'low',
    label: 'Low Risk',
    estimatedScore: 20,
    description: 'Estimated indicator derived from Low risk category',
  };
}

export function RiskGauge({ riskLevel }) {
  const meta = getRiskMeta(riskLevel);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (meta.estimatedScore / 100) * circumference;

  return (
    <div className={`risk-visual risk-${meta.key}`}>
      <div className="gauge-wrap" aria-label={`Estimated risk indicator ${meta.estimatedScore} out of 100`}>
        <svg className="gauge-svg" viewBox="0 0 104 104">
          <circle
            className="gauge-track"
            cx="52"
            cy="52"
            r={radius}
            strokeWidth="9"
            fill="none"
          />
          <circle
            className="gauge-fill"
            cx="52"
            cy="52"
            r={radius}
            strokeWidth="9"
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </svg>
        <div className="gauge-center">
          <span className="gauge-score">{meta.estimatedScore}</span>
          <span className="gauge-max">/ 100</span>
        </div>
      </div>

      <div className="risk-meter-info">
        <div className="risk-meter-top">
          <span className="meter-title">Estimated Risk Indicator</span>
          <span className="est-tag">Derived from {meta.label}</span>
        </div>

        <div className="progress-track" role="progressbar" aria-valuenow={meta.estimatedScore} aria-valuemin={0} aria-valuemax={100}>
          <div
            className="progress-fill"
            style={{ width: `${meta.estimatedScore}%` }}
          />
        </div>

        <p className="meter-note">
          Estimated visual indicator derived from the {meta.label} category — not a probability or a score returned by Gemini.
        </p>
      </div>
    </div>
  );
}
