/**
 * Helpers that turn Gemini's text analysis into calm, plain-English guidance
 * for someone who may feel scared or unfamiliar with technology.
 */

const PRESSURE_HOOK_RULES = [
  {
    id: 'urgency',
    label: 'Urgency',
    summary: 'Tries to rush you so you act before thinking.',
    keywords: [
      'urgent',
      'urgency',
      'immediate',
      'immediately',
      'right now',
      'act fast',
      'act now',
      'hurry',
      'rush',
      'expire',
      'deadline',
      'limited time',
      'within hours',
      'minutes',
      'quickly',
      'today only',
      'last chance',
    ],
  },
  {
    id: 'fear',
    label: 'Fear',
    summary: 'Uses scary news to make you panic.',
    keywords: [
      'fear',
      'panic',
      'scare',
      'alarm',
      'alarming',
      'suspend',
      'suspended',
      'blocked',
      'frozen',
      'locked',
      'compromised',
      'unauthorized',
      'hacked',
      'fraud',
      'danger',
      'emergency',
      'accident',
      'hospital',
    ],
  },
  {
    id: 'threats',
    label: 'Threats',
    summary: 'Warns of trouble or punishment if you do not obey.',
    keywords: [
      'threat',
      'threaten',
      'arrest',
      'police',
      'court',
      'legal',
      'lawsuit',
      'warrant',
      'fine',
      'penalty',
      'terminate',
      'closed',
      'consequence',
      'prosecut',
    ],
  },
  {
    id: 'secrecy',
    label: 'Secrecy',
    summary: 'Asks you to hide this from family or friends.',
    keywords: [
      'secret',
      'secrecy',
      'confidential',
      'do not tell',
      "don't tell",
      'keep quiet',
      'between us',
      'nobody',
      'private',
      'hide',
    ],
  },
  {
    id: 'pressure',
    label: 'Action Pressure',
    summary: 'Pushes you to click, reply, share a code, or pay.',
    keywords: [
      'pressure',
      'click',
      'link',
      'url',
      'verify',
      'reply',
      'call',
      'otp',
      'pin',
      'password',
      'pay',
      'transfer',
      'send money',
      'gift card',
      'download',
    ],
  },
];

/**
 * Inspects Gemini's warning_signs array and highlights detected scam hooks
 * (urgency, fear, threats, secrecy, pressure to act) in plain English.
 */
export function detectPressureTactics(warningSigns = []) {
  const cleanSigns = Array.isArray(warningSigns)
    ? warningSigns.filter((item) => typeof item === 'string' && item.trim())
    : [];

  if (cleanSigns.length === 0) {
    return [];
  }

  const combinedSigns = cleanSigns.join(' ').toLowerCase();

  return PRESSURE_HOOK_RULES.filter((rule) =>
    rule.keywords.some((keyword) => combinedSigns.includes(keyword))
  );
}

/**
 * Detects the general topic of a suspicious message so advice stays specific.
 */
function detectMessageContext(messageText = '', warningSigns = []) {
  const combined = `${messageText} ${(warningSigns || []).join(' ')}`.toLowerCase();

  if (
    /(bank|account|card|upi|payment|atm|credit|debit|kyc|wallet|paypal|transaction)/.test(
      combined
    )
  ) {
    return 'bank';
  }
  if (
    /(package|parcel|delivery|courier|customs|shipment|tracking|fedex|dhl|ups|usps|post office)/.test(
      combined
    )
  ) {
    return 'delivery';
  }
  if (
    /(tax|irs|police|court|warrant|government|fine|penalty|visa|passport|aadhaar|ssn)/.test(
      combined
    )
  ) {
    return 'government';
  }
  if (
    /(mom|mum|dad|son|daughter|sister|brother|friend|boss|ceo|new number|phone broke|stranded|hospital)/.test(
      combined
    )
  ) {
    return 'family';
  }
  if (
    /(password|login|sign in|otp|verification code|amazon|google|apple|microsoft|netflix|prize|won|lottery|job)/.test(
      combined
    )
  ) {
    return 'account';
  }
  return 'general';
}

/**
 * Returns a short, plain-English summary at the top of the result telling
 * a scared or non-technical user what to do immediately.
 */
export function getImmediateActionSummary(
  riskLevel,
  messageText = '',
  warningSigns = []
) {
  const level = (riskLevel || '').toLowerCase();
  const context = detectMessageContext(messageText, warningSigns);

  if (level === 'low') {
    return 'What to do right now: Fewer warning signs were found, so you do not need to panic. Still double-check who sent the message before clicking links or replying.';
  }

  switch (context) {
    case 'bank':
      return 'What to do right now: Stop and do not tap any link or call numbers in this message. Open your bank’s official app or call the number on your bank card instead.';
    case 'delivery':
      return 'What to do right now: Do not click the tracking link or pay any fee from this message. Check your parcel directly on the delivery company’s official website.';
    case 'government':
      return 'What to do right now: Take a breath and do not pay or reply. Real government agencies do not threaten arrest or demand instant payment by text.';
    case 'family':
      return 'What to do right now: Do not send money or gift cards yet. Call your family member or friend using the old phone number already saved in your contacts.';
    case 'account':
      return 'What to do right now: Do not tap any sign-in link or share a one-time code. Open the official app or website yourself to check your account.';
    default:
      return 'What to do right now: Stop before replying, clicking links, or sending money. Contact the sender separately using a website or phone number you already trust.';
  }
}

/**
 * Returns a simple, situation-specific way to verify independently
 * based on the pasted text and warning signs.
 */
export function getVerifyGuidance(messageText = '', warningSigns = []) {
  const context = detectMessageContext(messageText, warningSigns);

  switch (context) {
    case 'bank':
      return 'Open your bank’s official app or call the phone number on the back of your bank card. Do not use any link or phone number in this message.';
    case 'delivery':
      return 'Go straight to the delivery company’s official website or app and enter your tracking number there. Do not tap links in the message.';
    case 'government':
      return 'Real government offices do not threaten arrest or ask for urgent payment by text. Look up their official website yourself to check.';
    case 'family':
      return 'Call the person on their old phone number saved in your contacts. Ask a question only they would know before sending money.';
    case 'account':
      return 'Open the official app or type the website address yourself to check your account. Never sign in through a link someone sent you.';
    default:
      return 'Contact the person or company using a trusted app, website, or phone number you already have. Never use the link or number inside this message.';
  }
}

/**
 * Keeps Gemini's safe_actions and supplements them with tailored,
 * message-specific actions (e.g., links, OTPs, phone numbers, topic) when missing.
 */
export function buildTailoredSafeActions(
  geminiActions = [],
  messageText = '',
  warningSigns = []
) {
  const baseActions = Array.isArray(geminiActions)
    ? geminiActions.filter((item) => typeof item === 'string' && item.trim())
    : [];
  const lowerCombined = baseActions.join(' ').toLowerCase();
  const textLower = (messageText || '').toLowerCase();
  const context = detectMessageContext(messageText, warningSigns);
  const extras = [];

  if (
    /(https?:\/\/|www\.|\.[a-z]{2,}\/)/.test(textLower) &&
    !lowerCombined.includes('link')
  ) {
    extras.push('Do not tap or open the web link included in this message.');
  }

  if (
    /(otp|code|pin|password|cvv)/.test(textLower) &&
    !/(otp|code|pin|password)/.test(lowerCombined)
  ) {
    extras.push(
      'Never share one-time passcodes (OTPs), PINs, or passwords with anyone.'
    );
  }

  if (context === 'bank' && !lowerCombined.includes('card')) {
    extras.push(
      'Check your account directly in your bank’s official app or call the number on your bank card.'
    );
  } else if (context === 'delivery' && !lowerCombined.includes('tracking')) {
    extras.push(
      'Type your tracking number directly on the courier’s official website instead of using text links.'
    );
  } else if (context === 'family' && !lowerCombined.includes('saved')) {
    extras.push(
      'Call your family member or friend on their old saved number before sending any money.'
    );
  }

  return [...baseActions, ...extras].slice(0, 5);
}

/**
 * Returns a calm, honest headline without claiming the AI can prove a scam.
 */
export function getCalmHeadline(riskLevel, warningSigns = []) {
  const level = (riskLevel || '').toLowerCase();

  if (level === 'high') {
    return 'This message has strong warning signs.';
  }
  if (level === 'medium') {
    return 'This message has warning signs. Please check carefully.';
  }
  if (Array.isArray(warningSigns) && warningSigns.length > 0) {
    return 'This message looks lower risk, but still take a moment to verify.';
  }
  return 'Fewer warning signs were spotted, but always verify unexpected requests.';
}

/**
 * Replaces definitive "this is a scam" claims with honest warning-sign wording
 * so the UI never pretends the AI can prove a message is a scam.
 */
export function formatCautiousExplanation(explanation = '') {
  if (typeof explanation !== 'string' || !explanation.trim()) {
    return '';
  }

  let updated = explanation.trim();

  const phishingPattern =
    /\bthis message is (?:clearly |definitely |certainly )?(?:a )?(?:classic |typical |obvious )?phishing (?:scam|attempt|attack)[^.]*\.?/gi;
  const generalScamPattern =
    /\bthis message is (?:clearly |definitely |certainly )?(?:a )?(?:classic |typical |obvious )?scam[^.]*\.?/gi;
  const shortPhishingPattern =
    /\bthis is (?:clearly |definitely |certainly )?(?:a )?(?:classic |typical |obvious )?phishing (?:scam|attempt|attack)[^.]*\.?/gi;
  const shortScamPattern =
    /\bthis is (?:clearly |definitely |certainly )?(?:a )?(?:classic |typical |obvious )?scam[^.]*\.?/gi;

  updated = updated.replace(
    phishingPattern,
    'This message has strong phishing warning signs. Treat it as suspicious and verify independently.'
  );
  updated = updated.replace(
    shortPhishingPattern,
    'This message has strong phishing warning signs. Treat it as suspicious and verify independently.'
  );
  updated = updated.replace(
    generalScamPattern,
    'This message has strong warning signs. Treat it as suspicious and verify independently.'
  );
  updated = updated.replace(
    shortScamPattern,
    'This message has strong warning signs. Treat it as suspicious and verify independently.'
  );

  return updated.replace(/\s{2,}/g, ' ').trim();
}
