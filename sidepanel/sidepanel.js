/**
 * InsureShark  — Side Panel Controller
 * Manages UI interactions and coordinates with the negotiation engine
 */

// ===== Inline Engine (no ES module support in Chrome extension pages) =====
// We inline the engine logic directly since Chrome extensions don't support ES modules in side panels

// ===== TACTICS =====
const TACTICS = {
  COMPETITOR_CARD: { id: 'competitor_card', name: 'The Competitor Card', icon: '🃏', intensity: 7, phase: ['PRESSURE', 'ESCALATION'],
    templates: { opening: ["I've been doing some research and I received a quote from {competitor} for ${competitorRate}/month for the same coverage level. That's ${savings} less than what I'm currently paying. I'd really like to stay, but I need you to match or beat that rate.", "Before we continue, I should mention that {competitor} has offered me ${competitorRate}/month with comparable coverage. I'm seriously considering switching unless we can work something out today."], followUp: ["I understand you may not be able to match exactly, but I need to see a significant reduction. What's the best you can offer?", "That's not quite competitive with what I've been quoted elsewhere. Can you do better?"], counterObjections: { "cant_match": "I understand there are limits. In that case, I may need to proceed with the competing offer. Unless there's someone else I can speak with who has more flexibility?" } }
  },
  LOYALTY_PLAY: { id: 'loyalty_play', name: 'The Loyalty Play', icon: '', intensity: 5, phase: ['OPENING', 'PRESSURE'],
    templates: { opening: ["I've been a loyal customer for {years} years now, and in all that time I've had {claims} claims. I was surprised to see my premium increase. I'd like to understand why a long-standing customer with a clean record isn't being rewarded.", "Can you pull up my account history? You'll see {years} years of on-time payments and a spotless record. I think that kind of loyalty deserves a better rate than ${currentPremium}/month."], followUp: ["I believe long-term customers with clean records should be getting better rates, not worse. What loyalty discounts are available?", "I know you value retention. Losing a {years}-year customer over a rate increase doesn't make business sense."], counterObjections: { "rates_went_up": "I understand rates change, but a loyal customer with no claims shouldn't absorb the same increases as high-risk drivers." } }
  },
  CANCELLATION_BLUFF: { id: 'cancellation_bluff', name: 'The Cancellation Threat', icon: '', intensity: 9, phase: ['PRESSURE', 'ESCALATION'],
    templates: { opening: ["I've decided to cancel my policy. Before I do, I wanted to give you one last opportunity to retain me. Is there anything you can offer?", "I'm going to be straightforward — I'm prepared to switch today. My rate of ${currentPremium} doesn't reflect my value as a customer. What can you do to keep me?"], followUp: ["That's not enough to keep me. I can get ${competitorRate} elsewhere. Either we get close or I need to proceed with cancellation.", "Can you transfer me to your cancellation or retention department? They may have different offers."], counterObjections: { "gap_coverage": "I've already lined up a new policy. No gap. I just need my cancellation processed unless you can offer something better." } }
  },
  RETENTION_TRANSFER: { id: 'retention_transfer', name: 'Retention Department', icon: '', intensity: 8, phase: ['ESCALATION'],
    templates: { opening: ["I appreciate your help, but I think I need to speak with your retention or loyalty department. They may have access to offers not available at this level.", "I'd like to be transferred to your cancellation department, please. I want to discuss my options for either reducing my rate or ending my policy."], followUp: ["Thank you for the transfer. I've been a customer for {years} years with no claims. I need a rate that reflects that.", "What retention offers do you currently have available? I'm looking for a meaningful reduction, not a token discount."], counterObjections: { "no_retention_dept": "In that case, may I speak with a supervisor who has authority to adjust rates beyond standard pricing?" } }
  },
  SUPERVISOR_ESCALATION: { id: 'supervisor_escalation', name: 'Supervisor Escalation', icon: '', intensity: 8, phase: ['ESCALATION'],
    templates: { opening: ["I appreciate your help, but I feel we've reached the limit of what you can offer. Could I please speak with a supervisor who has more authority?", "I don't want to take up more of your time if you're unable to make further adjustments. Can you please escalate this to a manager?"], followUp: ["As a supervisor, I trust you have broader flexibility. I'm a {years}-year customer with a clean record paying ${currentPremium}/month. That's too high.", "I'm at the point where I need to decide today. I have quotes at ${competitorRate}. What's the best you can authorize?"], counterObjections: { "same_answer": "With all due respect, I'm not satisfied. What is the formal process for filing a complaint about rate increases?" } }
  },
  REGULATORY_CARD: { id: 'regulatory_card', name: 'The Regulatory Card', icon: '', intensity: 9, phase: ['ESCALATION'],
    templates: { opening: ["Under {state} insurance regulations, I'm entitled to a written explanation for any premium increase. Can you provide that?", "I've reviewed my state's Department of Insurance guidelines. I have the right to request a detailed breakdown of factors that led to my rate increase."], followUp: ["If this increase can't be justified by individual risk factors, I'd like to file a formal complaint with the insurance commissioner. But first, I'd prefer we resolve this.", "I'm aware that {state} has regulations around unfair rate discrimination. I want to make sure my increase is based on legitimate factors."], counterObjections: { "state_approved": "I understand it was approved at the market level, but my individual rate should reflect my unchanged risk profile." } }
  },
  BUNDLE_PROBE: { id: 'bundle_probe', name: 'The Bundle Probe', icon: '', intensity: 4, phase: ['INFORMATION', 'PRESSURE'],
    templates: { opening: ["Can you run a full discount audit on my account? I want every available discount applied — multi-car, multi-policy, homeowner, professional association, alumni, military, everything.", "What's the maximum discount stack I can get? Safe driver, low mileage, anti-theft, good credit, paperless, autopay — combine everything."], followUp: ["Can you also check occupational or affinity group discounts? I work in {occupation}.", "Are there any new discounts introduced since my last renewal that I'm not taking advantage of?"], counterObjections: { "already_applied": "Can you list exactly which discounts are currently applied? I want to verify none dropped off during renewal." } }
  },
  DEDUCTIBLE_TRADE: { id: 'deductible_trade', name: 'The Deductible Trade', icon: '', intensity: 3, phase: ['PRESSURE', 'CLOSE'],
    templates: { opening: ["I'm willing to increase my deductible from ${currentDeductible} to ${newDeductible} for a meaningful premium reduction. What would that save?", "Since I have a clean record and rarely claim, a higher deductible makes sense. Show me savings at ${newDeductible}."], followUp: ["Good start. Now combine that with the other discounts we discussed. What's my new total?", "If I raise my deductible AND add a bundled policy, what's the combined impact?"], counterObjections: { "risk_warning": "I understand the risk. With my clean record and emergency fund, I'm comfortable trading higher deductible for monthly savings." } }
  },
  GOOD_DRIVER: { id: 'good_driver', name: 'The Safe Driver Card', icon: '', intensity: 4, phase: ['OPENING', 'INFORMATION'],
    templates: { opening: ["Can you confirm what safe driver discounts are applied? I've had a clean record for {cleanYears} years — no accidents, no tickets, no claims.", "My MVR report is spotless. I should be in your lowest risk tier. Is my premium reflecting that?"], followUp: ["If my record is this clean, why isn't my premium lower? What other factors are driving it up?", "Do you offer accident forgiveness or claim-free rewards? After {cleanYears} years I should benefit."], counterObjections: { "other_factors": "My driving record should be the primary weight. A clean record for {cleanYears} years should outweigh market increases." } }
  },
  ANNUAL_PAYMENT: { id: 'annual_payment', name: 'Annual Payment Discount', icon: '', intensity: 2, phase: ['INFORMATION', 'CLOSE'],
    templates: { opening: ["What discount do I get for paying annually instead of monthly? I'm willing to pay upfront if savings are worth it.", "I know monthly payments usually include fees. What's the actual cost difference between monthly and annual?"], followUp: ["Combined with other adjustments, what's my new total annual premium?", "Any additional discounts for autopay combined with annual billing?"], counterObjections: { "no_discount": "Most carriers offer 5-15% for annual payment. That's surprising and another reason competing offers look more attractive." } }
  },
  SILENCE_PRESSURE: { id: 'silence_pressure', name: 'The Strategic Pause', icon: '', intensity: 6, phase: ['PRESSURE', 'ESCALATION'],
    templates: { opening: ["I need to review my options. I have several competing quotes and will decide within 24 hours.", "I'm not ready to commit at this rate. I've got other offers to review. Is this the absolute best before I go?"], followUp: ["Before I go, is there anything else — any final offer — you'd like to put on the table?", "I want to give you every opportunity to keep me. But the ball is in your court."], counterObjections: { "urgency_to_keep": "I appreciate the urgency. But I need the numbers to make sense. What's your final offer?" } }
  },
  FINAL_OFFER: { id: 'final_offer', name: 'The Final Offer', icon: '', intensity: 10, phase: ['CLOSE'],
    templates: { opening: ["Here's where I am: I need my premium at or below ${targetRate}/month with current coverage maintained. Can you make that happen, yes or no?", "I'm ready to decide right now. ${targetRate}/month is my number. If you can hit that, I'll renew today. If not, I have a competing policy ready."], followUp: ["Before I confirm: all coverage limits and deductibles remain the same, correct? And this rate is locked for the full term?", "Thank you. I'd like a written confirmation email showing the new premium, effective immediately."], counterObjections: { "cant_reach": "What IS the absolute lowest you can go? Give me your final number and I'll decide.", "close_but_not_exact": "How close can you get? If within $10-15 of my target, I can work with that. But full coverage must be maintained." } }
  }
};

function getTacticsForPhase(phase) {
  return Object.values(TACTICS).filter(t => t.phase.includes(phase));
}

function fillTemplate(template, variables) {
  let filled = template;
  for (const [key, value] of Object.entries(variables)) {
    filled = filled.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
    filled = filled.replace(new RegExp(`\\$\\{${key}\\}`, 'g'), `$${value}`);
  }
  return filled;
}

// ===== KNOWLEDGE BASE =====
const INSURANCE_DISCOUNTS = {
  auto: [
    { name: 'Safe Driver / Good Driver', avgSavings: '10-25%', description: 'Clean driving record for 3-5+ years' },
    { name: 'Multi-Car', avgSavings: '10-25%', description: 'Multiple vehicles on same policy' },
    { name: 'Multi-Policy / Bundle', avgSavings: '5-20%', description: 'Bundle auto with home/renters' },
    { name: 'Good Student', avgSavings: '5-15%', description: 'Full-time student with B average+' },
    { name: 'Defensive Driving Course', avgSavings: '5-15%', description: 'Complete approved course' },
    { name: 'Low Mileage', avgSavings: '5-15%', description: 'Under 7,500-10,000 miles/year' },
    { name: 'Anti-Theft Device', avgSavings: '5-15%', description: 'Alarm, GPS, VIN etching' },
    { name: 'Paid-in-Full / Annual', avgSavings: '5-12%', description: 'Pay full premium upfront' },
    { name: 'Automatic Payment', avgSavings: '3-8%', description: 'Enroll in autopay/EFT' },
    { name: 'Paperless Billing', avgSavings: '2-5%', description: 'Electronic statements' },
    { name: 'Loyalty / Tenure', avgSavings: '5-15%', description: 'Long-term customer 3-5+ years' },
    { name: 'Military / Veteran', avgSavings: '5-15%', description: 'Active military or veteran' },
    { name: 'Professional Group', avgSavings: '3-10%', description: 'Professional/alumni association' },
    { name: 'Telematics / Usage-Based', avgSavings: '10-30%', description: 'Driving monitoring app/device' },
    { name: 'Vehicle Safety Features', avgSavings: '5-10%', description: 'ABS, airbags, collision avoidance' },
    { name: 'Homeowner', avgSavings: '3-10%', description: 'Own your home (even without bundle)' },
    { name: 'Good Credit', avgSavings: '10-25%', description: 'Good credit/insurance score' },
    { name: 'New Car', avgSavings: '5-10%', description: 'Vehicle less than 3 years old' }
  ],
  home: [
    { name: 'Multi-Policy / Bundle', avgSavings: '5-20%', description: 'Bundle with auto' },
    { name: 'Security System', avgSavings: '5-15%', description: 'Monitored alarm/smart security' },
    { name: 'Claims-Free', avgSavings: '5-20%', description: 'No claims for 3-5+ years' },
    { name: 'New Roof', avgSavings: '5-20%', description: 'Replaced within 10 years' },
    { name: 'New Home', avgSavings: '5-15%', description: 'Built within last 10 years' },
    { name: 'Impact-Resistant Roof', avgSavings: '5-35%', description: 'Class 4 roofing materials' },
    { name: 'Paid-in-Full', avgSavings: '5-12%', description: 'Pay full premium upfront' },
    { name: 'Gated Community', avgSavings: '5-10%', description: 'HOA or gated neighborhood' },
    { name: 'Fire / Smoke Detectors', avgSavings: '2-5%', description: 'Hardwired smoke and CO detectors' },
    { name: 'Sprinkler System', avgSavings: '5-10%', description: 'Whole-home sprinkler system' },
    { name: 'Retired / Work from Home', avgSavings: '3-10%', description: 'Home occupied during day' },
    { name: 'Loyalty', avgSavings: '5-15%', description: 'Long-term customer' },
    { name: 'Wind Mitigation', avgSavings: '10-45%', description: 'Wind-resistant features (FL & coastal)' },
    { name: 'Good Credit', avgSavings: '10-25%', description: 'Good credit score' }
  ],
  renters: [
    { name: 'Multi-Policy Bundle', avgSavings: '5-15%', description: 'Bundle with auto insurance' },
    { name: 'Security System', avgSavings: '5-10%', description: 'Monitored alarm or smart locks' },
    { name: 'Smoke/CO Detectors', avgSavings: '2-5%', description: 'Working detectors in unit' },
    { name: 'Claims-Free', avgSavings: '5-15%', description: 'No claims in 3+ years' },
    { name: 'Paid-in-Full', avgSavings: '5-10%', description: 'Annual payment' },
    { name: 'Autopay/Paperless', avgSavings: '3-8%', description: 'Auto-pay + e-billing' },
    { name: 'Good Credit', avgSavings: '5-15%', description: 'Good credit score' },
    { name: 'Gated Community', avgSavings: '3-8%', description: 'Secured building or gated complex' },
    { name: 'Loyalty', avgSavings: '3-10%', description: 'Multi-year customer' },
    { name: 'Higher Deductible', avgSavings: '5-15%', description: 'Raise deductible from $500 to $1000+' }
  ],
  life: [
    { name: 'Non-Smoker / Tobacco-Free', avgSavings: '20-50%', description: 'No tobacco use in 12+ months' },
    { name: 'Preferred Plus / Elite', avgSavings: '15-30%', description: 'Exceptional health + BMI' },
    { name: 'Annual Payment', avgSavings: '5-8%', description: 'Pay annually vs monthly' },
    { name: 'Term Conversion', avgSavings: '10-20%', description: 'Convert whole to term for savings' },
    { name: 'Healthy BMI', avgSavings: '5-15%', description: 'BMI within preferred range' },
    { name: 'No Hazardous Activities', avgSavings: '5-20%', description: 'No skydiving, racing, etc.' },
    { name: 'Multi-Policy', avgSavings: '5-10%', description: 'Bundle with same carrier' },
    { name: 'Employer Group Rate', avgSavings: '10-25%', description: 'Group life through employer' },
    { name: 'Right-Size Coverage', avgSavings: '10-30%', description: 'Reduce face value to actual need' }
  ],
  health: [
    { name: 'Wellness Program', avgSavings: '5-15%', description: 'Complete health assessments/screenings' },
    { name: 'Non-Smoker', avgSavings: '15-30%', description: 'Tobacco-free discount' },
    { name: 'HSA-Compatible HDHP', avgSavings: '15-30%', description: 'Switch to high-deductible health plan with HSA' },
    { name: 'Preventive Care Credits', avgSavings: '3-10%', description: 'Regular check-ups and gym membership' },
    { name: 'Group Rate (Employer)', avgSavings: '20-40%', description: 'Employer-sponsored group plan' },
    { name: 'Premium Tax Credits', avgSavings: '20-80%', description: 'ACA marketplace subsidies if eligible' },
    { name: 'Higher Deductible', avgSavings: '10-25%', description: 'Raise deductible, lower monthly' },
    { name: 'In-Network Only', avgSavings: '10-20%', description: 'HMO vs PPO savings' },
    { name: 'Family Plan Optimization', avgSavings: '5-15%', description: 'Right-size plan to actual usage' }
  ],
  umbrella: [
    { name: 'Multi-Policy Bundle', avgSavings: '10-20%', description: 'Bundle with auto+home at same carrier' },
    { name: 'Clean Claims History', avgSavings: '5-15%', description: 'No claims on underlying policies' },
    { name: 'Loyalty', avgSavings: '5-10%', description: 'Long-term customer' },
    { name: 'Higher Underlying Limits', avgSavings: '5-15%', description: 'Raise auto/home liability reduces umbrella cost' },
    { name: 'Paid-in-Full', avgSavings: '5-10%', description: 'Annual payment' },
    { name: 'Good Credit', avgSavings: '5-15%', description: 'Good credit score' },
    { name: 'Right-Size Coverage', avgSavings: '10-25%', description: 'Match coverage to actual net worth' }
  ],
  condo: [
    { name: 'HOA Master Policy Overlap', avgSavings: '10-25%', description: 'Avoid duplicate coverage with HOA policy' },
    { name: 'Multi-Policy Bundle', avgSavings: '5-15%', description: 'Bundle with auto' },
    { name: 'Security / Gated', avgSavings: '5-10%', description: 'Secure building with doorman or gate' },
    { name: 'Claims-Free', avgSavings: '5-15%', description: 'No claims in 3+ years' },
    { name: 'Fire Floor', avgSavings: '3-8%', description: 'Lower floors (easier fire access)' },
    { name: 'Paid-in-Full', avgSavings: '5-10%', description: 'Annual payment' },
    { name: 'Sprinklers / Alarms', avgSavings: '5-10%', description: 'Building fire protection' }
  ],
  motorcycle: [
    { name: 'Safety Course', avgSavings: '5-15%', description: 'MSF or approved riding course' },
    { name: 'Anti-Theft Device', avgSavings: '5-10%', description: 'GPS tracker, disc lock, alarm' },
    { name: 'Seasonal/Storage', avgSavings: '10-25%', description: 'Layup/storage period discount' },
    { name: 'Multi-Vehicle', avgSavings: '10-20%', description: 'Multiple bikes on one policy' },
    { name: 'Multi-Policy Bundle', avgSavings: '5-15%', description: 'Bundle with auto/home' },
    { name: 'Clean Record', avgSavings: '10-20%', description: 'No tickets or accidents' },
    { name: 'Paid-in-Full', avgSavings: '5-10%', description: 'Pay full term upfront' },
    { name: 'Mature Rider', avgSavings: '5-15%', description: 'Rider age 25+ or experience 5+ years' },
    { name: 'Association Member', avgSavings: '3-10%', description: 'AMA or riding club member' }
  ],
  boat: [
    { name: 'Boating Safety Course', avgSavings: '5-15%', description: 'Coast Guard or state-approved course' },
    { name: 'Multi-Policy Bundle', avgSavings: '5-15%', description: 'Bundle with auto/home' },
    { name: 'Clean Boating Record', avgSavings: '5-15%', description: 'No accidents or violations' },
    { name: 'Storage Period', avgSavings: '10-30%', description: 'Layup discount while winterized' },
    { name: 'Diesel Engine', avgSavings: '5-10%', description: 'Lower fire risk vs gasoline' },
    { name: 'Navigation Equipment', avgSavings: '3-8%', description: 'GPS, radar, VHF radio' },
    { name: 'Paid-in-Full', avgSavings: '5-10%', description: 'Annual payment' },
    { name: 'Fire Suppression', avgSavings: '3-8%', description: 'Automatic fire suppression system' }
  ],
  business: [
    { name: 'Business Owner Policy (BOP)', avgSavings: '15-30%', description: 'Bundle general liability + property' },
    { name: 'Claims-Free', avgSavings: '5-20%', description: 'No claims in 3-5+ years' },
    { name: 'Safety Program', avgSavings: '5-15%', description: 'Documented safety procedures and training' },
    { name: 'Multi-Policy Bundle', avgSavings: '10-20%', description: 'Bundle multiple business coverages' },
    { name: 'Higher Deductible', avgSavings: '5-15%', description: 'Raise deductible for premium savings' },
    { name: 'Industry Association', avgSavings: '5-10%', description: 'Chamber of commerce / trade group' },
    { name: 'Paid-in-Full', avgSavings: '5-10%', description: 'Annual payment' },
    { name: 'Security Measures', avgSavings: '5-10%', description: 'Cameras, alarms, secure entry' },
    { name: 'Workers Comp Experience Mod', avgSavings: '10-40%', description: 'Low experience modification rate' }
  ]
};

const STATE_REGULATIONS = {
  'California': { rateIncrease: 'Insurers must file rate changes with CA DOI. Consumers can request public hearing.', rightToExplanation: 'Right to detailed written explanation of rate calculation.', department: 'California Department of Insurance', complaintUrl: 'https://www.insurance.ca.gov/01-consumers/101-help/', specialNotes: 'Prop 103 requires prior approval. Credit score cannot be used for auto insurance.' },
  'Texas': { rateIncrease: 'File-and-use system. Rates filed with TDI.', rightToExplanation: 'Can request explanation of rating factors.', department: 'Texas Department of Insurance', complaintUrl: 'https://www.tdi.texas.gov/consumer/complaints/', specialNotes: 'Benchmark rate system. Ask if insurer is above benchmark.' },
  'Florida': { rateIncrease: 'Rates filed with FL OIR. Increases over 15% may require hearing.', rightToExplanation: 'Can request individual rating information.', department: 'Florida Office of Insurance Regulation', complaintUrl: 'https://www.myfloridacfo.com/division/consumers/', specialNotes: 'Focus on wind mitigation credits for savings.' },
  'New York': { rateIncrease: 'Prior approval required for all rate changes.', rightToExplanation: 'Full transparency on rating factors required by law.', department: 'NY Department of Financial Services', complaintUrl: 'https://www.dfs.ny.gov/consumers/file-complaint', specialNotes: 'Strong consumer protection. Threaten DFS complaint for leverage.' },
  'Default': { rateIncrease: 'Most states require insurers to file rate changes. You can request documentation.', rightToExplanation: 'In most states, you have the right to understand why your rate changed.', department: 'Your State Department of Insurance', complaintUrl: 'https://www.naic.org/state_web_map.htm', specialNotes: 'Contact your state insurance department for specific rights.' }
};

// ===== PHASES =====
const PHASES = {
  OPENING: { name: 'Opening', icon: '', color: '#4ECDC4', tips: ['Be polite but firm — set the tone early', 'Mention your tenure and clean record immediately', 'State that you\'re exploring other options'] },
  INFORMATION: { name: 'Info Gathering', icon: '', color: '#FFD93D', tips: ['Ask pointed questions about what changed', 'Don\'t accept vague "market conditions" answers', 'Document every reason they give'] },
  PRESSURE: { name: 'Pressure', icon: '', color: '#FF6B35', tips: ['Deploy competitor quotes now', 'Stack multiple tactics', 'Don\'t accept the first discount offered', 'Push for 15-25% reduction'] },
  ESCALATION: { name: 'Escalation', icon: '', color: '#FF1744', tips: ['Retention departments have deeper discounts', 'Supervisors can override standard pricing', 'Mentioning regulatory complaints creates urgency'] },
  CLOSE: { name: 'Close', icon: '', color: '#00E676', tips: ['Get rate in writing', 'Verify ALL coverage is same', 'Get confirmation number', 'Set reminder for next renewal'] }
};

const PHASE_ORDER = ['OPENING', 'INFORMATION', 'PRESSURE', 'ESCALATION', 'CLOSE'];

// ===== APP STATE =====
let state = {
  currentPhase: 'OPENING',
  isActive: false,
  siteEnabled: false,
  customerProfile: null,
  conversationHistory: [],
  offersReceived: [],
  tacticsUsed: [],
  startTime: null,
  privacy: { ephemeral: false },
  aiConfig: { authToken: '' }
};

const LATENCY_TARGET_MS = 1500;
const MAX_PERF_SAMPLES = 60;
let analysisTaskSeq = 0;
let latestQueuedTaskId = 0;
let activeAnalysisTask = null;
let pendingLatestTask = null;
const perfStats = {
  samples: [],
  p95Ms: null
};

// ===== DOM HELPERS =====
const $ = id => document.getElementById(id);
const $$ = sel => document.querySelectorAll(sel);
const UI = globalThis.InsureSharkUI || {};
const escapeHtml = UI.escapeHtml || (value => String(value ?? ''));
const safeText = UI.safeText || ((value, fallback = '') => {
  const text = String(value ?? '').trim();
  return text || fallback;
});
const setAiStatus = UI.setAiStatus || ((el, mode, label) => {
  if (!el) return;
  el.innerHTML = `<span class="ai-status-dot ${mode === 'offline' ? 'offline' : 'online'}"></span><span class="ai-status-text">${escapeHtml(label)}</span>`;
});
const makeBadge = UI.makeBadge || ((className, text) => {
  const span = document.createElement('span');
  span.className = `analysis-badge ${className}`.trim();
  span.textContent = safeText(text);
  return span;
});
const clearElement = UI.clearElement || (el => { if (el) el.innerHTML = ''; });

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initSetup();
  initPlaybook();
  initBattle();
  initCallListener();
  initModals();
  loadState();
  refreshSiteStatus();

  // Listen for AI error/recovery events from gemini.js
  window.addEventListener('insureshark-ai-error', () => {
    if (typeof showAiError === 'function') showAiError();
  });
  window.addEventListener('insureshark-ai-ok', () => {
    if (typeof hideAiError === 'function') hideAiError();
  });
});

// ===== TABS =====
function initTabs() {
  $$('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      $$('.tab').forEach(t => t.classList.remove('active'));
      $$('.tab-content').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      $(`${target}Panel`).classList.add('active');
    });
  });
}

// ===== SETUP =====
function initSetup() {
  $('startSession').addEventListener('click', startSession);
  $('goToSetup').addEventListener('click', () => {
    $$('.tab').forEach(t => t.classList.remove('active'));
    $$('.tab-content').forEach(p => p.classList.remove('active'));
    $('tabSetup').classList.add('active');
    $('setupPanel').classList.add('active');
  });

  // Dynamic coverage checklist based on insurance type
  $('insuranceType').addEventListener('change', updateCoverageChecklist);
  updateCoverageChecklist(); // populate initial

  const enableSiteBtn = $('enableSiteAccess');
  if (enableSiteBtn) {
    enableSiteBtn.addEventListener('click', () => ensureSiteAccess(true));
  }

  const clearBtn = $('clearAllDataBtn');
  if (clearBtn) {
    clearBtn.addEventListener('click', clearAllData);
  }

  const privacyCheckbox = $('privacyEphemeral');
  if (privacyCheckbox) {
    privacyCheckbox.addEventListener('change', () => {
      state.privacy.ephemeral = privacyCheckbox.checked;
      saveState();
    });
  }

  const authTokenInput = $('workerAuthToken');
  if (authTokenInput) {
    authTokenInput.addEventListener('change', () => {
      state.aiConfig.authToken = authTokenInput.value.trim();
      gemini.setAuthToken(state.aiConfig.authToken);
      saveAiConfig();
    });
  }

  loadAiConfig();
}

function loadAiConfig() {
  if (typeof chrome === 'undefined' || !chrome.storage) return;
  chrome.storage.local.get(['insureSharkAiConfig'], (data) => {
    const config = data.insureSharkAiConfig || {};
    state.aiConfig = {
      authToken: safeText(config.authToken)
    };
    const authTokenInput = $('workerAuthToken');
    if (authTokenInput) authTokenInput.value = state.aiConfig.authToken;
    gemini.setAuthToken(state.aiConfig.authToken);
  });
}

function saveAiConfig() {
  if (typeof chrome === 'undefined' || !chrome.storage) return;
  chrome.storage.local.set({
    insureSharkAiConfig: {
      authToken: state.aiConfig.authToken
    }
  });
}

function ensureSiteAccess(promptUser = false) {
  return new Promise(resolve => {
    if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
      resolve(false);
      return;
    }

    chrome.runtime.sendMessage({ type: 'ENSURE_CONTENT_SCRIPT', promptUser }, (response) => {
      const ok = Boolean(response?.ok);
      refreshSiteStatus();
      const enableBtn = $('enableSiteAccess');
      if (ok && enableBtn) enableBtn.classList.remove('pulse');
      if (promptUser) {
        if (ok) {
          alert('InsureShark is now enabled for this site.');
        } else {
          alert(response?.error || 'Unable to enable this site. Open a supported insurer page and try again.');
        }
      }
      resolve(ok);
    });
  });
}

function refreshSiteStatus() {
  return new Promise(resolve => {
    if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
      state.siteEnabled = false;
      updateUI();
      resolve(false);
      return;
    }

    chrome.runtime.sendMessage({ type: 'GET_SITE_STATUS' }, (response) => {
      state.siteEnabled = Boolean(response?.enabled);
      updateUI();
      resolve(state.siteEnabled);
    });
  });
}

function clearAllData() {
  if (!confirm('Clear all saved InsureShark data (session history, savings history, and AI config)?')) return;

  const resetState = {
    currentPhase: 'OPENING',
    isActive: false,
    customerProfile: null,
    conversationHistory: [],
    offersReceived: [],
    tacticsUsed: [],
    startTime: null,
    geminiActive: false,
    privacy: { ephemeral: false },
    aiConfig: { authToken: '' }
  };
  state = { ...state, ...resetState };
  resetAnalysisPipeline();

  if (typeof chrome !== 'undefined' && chrome.storage) {
    chrome.storage.local.remove([
      'sharkState',
      'savingsHistory',
      'totalSaved',
      'totalNegotiations',
      'activeTabId',
      'sessionProfile',
      'sessionActive',
      'sessionEphemeral',
      'agentMessage',
      'chatDetected',
      'insureSharkAiConfig'
    ], () => {
      localStorage.removeItem('sharkState');
      const authTokenInput = $('workerAuthToken');
      if (authTokenInput) authTokenInput.value = '';
      const privacyCheckbox = $('privacyEphemeral');
      if (privacyCheckbox) privacyCheckbox.checked = false;
      gemini.setAuthToken('');
      updateUI();
      loadSavingsHistory();
      alert('Saved data cleared.');
    });
    return;
  }

  localStorage.removeItem('sharkState');
  const authTokenInput = $('workerAuthToken');
  if (authTokenInput) authTokenInput.value = '';
  const privacyCheckbox = $('privacyEphemeral');
  if (privacyCheckbox) privacyCheckbox.checked = false;
  gemini.setAuthToken('');
  updateUI();
  loadSavingsHistory();
  alert('Saved data cleared.');
}

async function startSession() {
  const profile = {
    company: $('companySelect').value,
    currentPremium: parseFloat($('currentPremium').value) || 0,
    increaseAmount: parseFloat($('increaseAmount').value) || 0,
    targetRate: parseFloat($('targetRate').value) || 0,
    competitor: $('competitorName').value || 'a competing carrier',
    competitorName: $('competitorName').value || 'a competing carrier',
    competitorRate: parseFloat($('competitorRate').value) || 0,
    yearsAsCustomer: $('yearsCustomer').value || '5+',
    yearsCustomer: $('yearsCustomer').value || '5+',
    claimsCount: $('claimsCount').value || '0',
    cleanYears: $('cleanYears').value || '5+',
    state: $('stateSelect').value || 'Default',
    insuranceType: $('insuranceType').value || 'auto',
    requiredCoverage: getRequiredCoverage()
  };

  if (!profile.currentPremium) {
    alert('Please enter your current monthly premium to start.');
    return;
  }

  // Auto-calculate missing values
  if (!profile.targetRate) {
    profile.targetRate = Math.round(profile.currentPremium * 0.75);
  }
  if (!profile.competitorRate) {
    profile.competitorRate = Math.round(profile.currentPremium * 0.8);
  }

  state.customerProfile = profile;
  state.currentPhase = 'OPENING';
  // Wire renewal date → alarm
  const renewalInput = $('renewalDate');
  if (renewalInput && renewalInput.value) {
    setupRenewalAlert(renewalInput.value);
  }

  state.isActive = true;
  state.conversationHistory = [];
  state.offersReceived = [];
  state.tacticsUsed = [];
  state.startTime = Date.now();
  state.runtimePerf = null;
  perfStats.samples = [];
  perfStats.p95Ms = null;
  resetAnalysisPipeline();
  state.privacy.ephemeral = Boolean($('privacyEphemeral')?.checked);
  state.aiConfig.authToken = $('workerAuthToken')?.value.trim() || '';
  gemini.setAuthToken(state.aiConfig.authToken);
  saveAiConfig();

  const hasSiteAccess = await ensureSiteAccess(false);
  if (!hasSiteAccess) {
    const enableBtn = $('enableSiteAccess');
    if (enableBtn) enableBtn.classList.add('pulse');
  }

  // Initialize Gemini AI automatically (API key is on the server)
  const aiStatusEl = $('aiStatus');
  if (!state.aiConfig.authToken) {
    state.geminiActive = false;
    setAiStatus(aiStatusEl, 'offline', 'AI offline — add your worker auth token in Setup');
  } else {
    gemini.init(profile);
    state.geminiActive = true;
    setAiStatus(aiStatusEl, 'online', 'Gemini AI active — analyzing in real-time');
  }

  updateUI();
  saveState();

  if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
    chrome.runtime.sendMessage({
      type: 'SESSION_STARTED',
      profile: state.privacy.ephemeral ? { insuranceType: profile.insuranceType, company: profile.company } : profile,
      ephemeral: state.privacy.ephemeral
    });
  }

  // Switch to Battle tab
  $$('.tab').forEach(t => t.classList.remove('active'));
  $$('.tab-content').forEach(p => p.classList.remove('active'));
  $('tabBattle').classList.add('active');
  $('battlePanel').classList.add('active');

  // Show opening moves — AGGRESSIVE
  showOpeningMoves();

  // Also generate playbook
  generatePlaybook();
}

// ===== COVERAGE OPTIONS PER TYPE =====
const COVERAGE_OPTIONS = {
  auto: [
    { value: 'collision', label: 'Collision', checked: true },
    { value: 'comprehensive', label: 'Comprehensive', checked: true },
    { value: 'bodilyInjury', label: 'Bodily Injury Liability', checked: true },
    { value: 'propertyDamage', label: 'Property Damage Liability', checked: true },
    { value: 'uninsuredMotorist', label: 'Uninsured/Underinsured Motorist', checked: false },
    { value: 'medicalPayments', label: 'Medical Payments / PIP', checked: false },
    { value: 'rentalReimbursement', label: 'Rental Reimbursement', checked: false },
    { value: 'roadsideAssistance', label: 'Roadside Assistance', checked: false },
    { value: 'gapInsurance', label: 'Gap Insurance', checked: false }
  ],
  home: [
    { value: 'dwelling', label: 'Dwelling Coverage', checked: true },
    { value: 'personalProperty', label: 'Personal Property', checked: true },
    { value: 'liability', label: 'Liability Protection', checked: true },
    { value: 'additionalLiving', label: 'Additional Living Expenses', checked: true },
    { value: 'otherStructures', label: 'Other Structures (garage, fence)', checked: false },
    { value: 'waterBackup', label: 'Water/Sewer Backup', checked: false },
    { value: 'scheduledProperty', label: 'Scheduled Personal Property (jewelry, art)', checked: false },
    { value: 'identityTheft', label: 'Identity Theft Protection', checked: false }
  ],
  renters: [
    { value: 'personalProperty', label: 'Personal Property', checked: true },
    { value: 'liability', label: 'Liability Protection', checked: true },
    { value: 'additionalLiving', label: 'Additional Living Expenses', checked: true },
    { value: 'medicalPayments', label: 'Medical Payments to Others', checked: false },
    { value: 'scheduledProperty', label: 'Scheduled Property (electronics, jewelry)', checked: false },
    { value: 'identityTheft', label: 'Identity Theft Protection', checked: false },
    { value: 'waterBackup', label: 'Water/Sewer Backup', checked: false }
  ],
  life: [
    { value: 'deathBenefit', label: 'Death Benefit', checked: true },
    { value: 'accidentalDeath', label: 'Accidental Death Rider', checked: false },
    { value: 'waiverPremium', label: 'Waiver of Premium (disability)', checked: false },
    { value: 'termConversion', label: 'Term Conversion Privilege', checked: false },
    { value: 'criticalIllness', label: 'Critical Illness Rider', checked: false },
    { value: 'childRider', label: 'Child Term Rider', checked: false },
    { value: 'returnPremium', label: 'Return of Premium', checked: false }
  ],
  health: [
    { value: 'hospitalization', label: 'Hospitalization', checked: true },
    { value: 'prescriptionDrugs', label: 'Prescription Drug Coverage', checked: true },
    { value: 'preventiveCare', label: 'Preventive Care', checked: true },
    { value: 'mentalHealth', label: 'Mental Health / Behavioral', checked: true },
    { value: 'maternity', label: 'Maternity / Newborn Care', checked: false },
    { value: 'dental', label: 'Dental Coverage', checked: false },
    { value: 'vision', label: 'Vision Coverage', checked: false },
    { value: 'specialist', label: 'Specialist Access', checked: false },
    { value: 'outOfNetwork', label: 'Out-of-Network Coverage', checked: false }
  ],
  umbrella: [
    { value: 'excessLiability', label: 'Excess Liability', checked: true },
    { value: 'personalInjury', label: 'Personal Injury (libel, slander)', checked: false },
    { value: 'landlordProtection', label: 'Landlord Protection', checked: false },
    { value: 'worldwideCoverage', label: 'Worldwide Coverage', checked: false }
  ],
  condo: [
    { value: 'interiorDwelling', label: 'Interior Dwelling (walls-in)', checked: true },
    { value: 'personalProperty', label: 'Personal Property', checked: true },
    { value: 'liability', label: 'Liability Protection', checked: true },
    { value: 'lossAssessment', label: 'Loss Assessment (HOA)', checked: true },
    { value: 'additionalLiving', label: 'Additional Living Expenses', checked: false },
    { value: 'waterBackup', label: 'Water/Sewer Backup', checked: false }
  ],
  motorcycle: [
    { value: 'collision', label: 'Collision', checked: true },
    { value: 'comprehensive', label: 'Comprehensive', checked: true },
    { value: 'bodilyInjury', label: 'Bodily Injury Liability', checked: true },
    { value: 'propertyDamage', label: 'Property Damage Liability', checked: true },
    { value: 'uninsuredMotorist', label: 'Uninsured Motorist', checked: false },
    { value: 'medicalPayments', label: 'Medical Payments', checked: false },
    { value: 'customParts', label: 'Custom Parts & Equipment', checked: false },
    { value: 'roadsideAssistance', label: 'Roadside Assistance', checked: false }
  ],
  boat: [
    { value: 'hullDamage', label: 'Hull / Physical Damage', checked: true },
    { value: 'liability', label: 'Watercraft Liability', checked: true },
    { value: 'medicalPayments', label: 'Medical Payments', checked: false },
    { value: 'uninsuredBoater', label: 'Uninsured Boater', checked: false },
    { value: 'personalEffects', label: 'Personal Effects', checked: false },
    { value: 'towing', label: 'On-Water Towing', checked: false },
    { value: 'fuelSpill', label: 'Fuel Spill Liability', checked: false }
  ],
  business: [
    { value: 'generalLiability', label: 'General Liability', checked: true },
    { value: 'commercialProperty', label: 'Commercial Property', checked: true },
    { value: 'businessInterruption', label: 'Business Interruption', checked: true },
    { value: 'professionalLiability', label: 'Professional Liability / E&O', checked: false },
    { value: 'workersComp', label: 'Workers Compensation', checked: false },
    { value: 'commercialAuto', label: 'Commercial Auto', checked: false },
    { value: 'cyberLiability', label: 'Cyber Liability', checked: false },
    { value: 'employmentPractices', label: 'Employment Practices Liability', checked: false }
  ]
};

function updateCoverageChecklist() {
  const type = $('insuranceType').value || 'auto';
  const options = COVERAGE_OPTIONS[type] || COVERAGE_OPTIONS.auto;
  const container = $('coverageChecklist');
  clearElement(container);
  options.forEach(opt => {
    const label = document.createElement('label');
    label.className = 'checkbox-item';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = opt.value;
    input.checked = Boolean(opt.checked);

    label.appendChild(input);
    label.appendChild(document.createTextNode(` ${opt.label}`));
    container.appendChild(label);
  });
}

function getRequiredCoverage() {
  const coverage = {};
  $$('#coverageChecklist input:checked').forEach(cb => {
    coverage[cb.value] = true;
  });
  return coverage;
}

// ===== BATTLE =====
function initBattle() {
  $('processAgentMsg').addEventListener('click', processAgentMessage);
  $('advancePhase').addEventListener('click', advancePhase);
  $('getDiscounts').addEventListener('click', showDiscounts);
  $('getRegulations').addEventListener('click', showRegulations);

  // Accept deal
  const acceptBtn = $('acceptDealBtn');
  if (acceptBtn) acceptBtn.addEventListener('click', () => acceptDeal());

  // Retry AI
  const retryBtn = $('retryAiBtn');
  if (retryBtn) retryBtn.addEventListener('click', () => {
    hideAiError();
    if (!state.aiConfig.authToken) {
      state.geminiActive = false;
      setAiStatus($('aiStatus'), 'offline', 'AI offline — add your worker auth token in Setup');
      return;
    }
    if (state.customerProfile) {
      gemini.init(state.customerProfile);
      state.geminiActive = true;
      setAiStatus($('aiStatus'), 'online', 'Gemini AI reconnecting...');
    }
  });

  // Go to setup CTA (from empty state)
  const setupBtn = $('goToSetup');
  if (setupBtn) setupBtn.addEventListener('click', () => {
    $$('.tab').forEach(t => t.classList.remove('active'));
    $$('.tab-content').forEach(p => p.classList.remove('active'));
    $('tabSetup').classList.add('active');
    $('setupPanel').classList.add('active');
  });

  // Enter key in agent input
  $('agentMessageInput').addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      processAgentMessage();
    }
  });

  // Quick-type shortcut buttons
  $$('.btn-quick').forEach(btn => {
    btn.addEventListener('click', () => handleQuickType(btn.dataset.quick));
  });
}

// ===== CALL LISTENER — AUTO-TURN DETECTION ENGINE =====
// Architecture:
//   1. AudioContext AnalyserNode → real-time volume meter + silence detection
//   2. Web Speech API (continuous) → transcription
//   3. Silence-gap heuristic (>= 1.5s gap = new turn)
//   4. Speaker attribution heuristic (length + vocabulary → agent vs me)
//   5. Web Speech Synthesis → read aloud suggested counter-scripts
//   6. Keyboard shortcuts 1/2/3 → copy response cards

let recognition = null;
let isListening = false;
let isPaused = false;
let transcriptChunks = [];
let chunkIdCounter = 0;
let interimElement = null;

// Auto-turn state
let lastSpeechTime = Date.now();
let lastTurnSpeaker = null;       // 'agent' | 'me' | null
let currentTurnBuffer = '';       // accumulates text within a turn
let silenceCheckInterval = null;
let holdBannerShown = false;
let holdCheckTimeout = null;

// Audio context for volume meter
let audioCtx = null;
let analyser = null;
let micStream = null;
let volumeMeterInterval = null;

// Speech synthesis
let currentUtterance = null;

// ===== INIT =====
function initCallListener() {
  $('toggleMic').addEventListener('click', toggleListening);
  $('pauseMic')?.addEventListener('click', togglePause);
  $('tagAgent').addEventListener('click', () => tagLastChunk('agent'));
  $('tagMe').addEventListener('click', () => tagLastChunk('me'));
  $('exportTranscript').addEventListener('click', exportTranscript);
  $('clearTranscript').addEventListener('click', clearTranscript);

  // Keyboard shortcuts: 1, 2, 3 copy response cards
  document.addEventListener('keydown', handleResponseKeyShortcut);
}

// ===== KEYBOARD SHORTCUTS =====
function handleResponseKeyShortcut(e) {
  // Only fire when NOT typing in an input/textarea
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (!['1','2','3'].includes(e.key)) return;

  const idx = parseInt(e.key) - 1;
  const cards = document.querySelectorAll('#responsesList .response-card');
  if (!cards[idx]) return;

  const textEl = cards[idx].querySelector('.response-text');
  if (!textEl) return;

  const text = textEl.textContent;
  navigator.clipboard.writeText(text).then(() => {
    showToast(` Response ${e.key} copied!`);
    // Flash the card
    cards[idx].style.outline = '2px solid var(--accent-green)';
    setTimeout(() => cards[idx].style.outline = '', 1000);
  }).catch(() => {});
}

function showToast(msg) {
  const existing = document.getElementById('shortcutToast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.id = 'shortcutToast';
  toast.className = 'shortcut-toast';
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 2000);
}

// ===== MIC TOGGLE =====
function toggleListening() {
  if (isListening) {
    stopListening();
  } else {
    startListening();
  }
}

function togglePause() {
  if (!isListening) return;
  isPaused = !isPaused;
  const btn = $('pauseMic');
  if (!btn) return;
  if (isPaused) {
    recognition?.stop();
    btn.textContent = '▶ Resume';
    btn.classList.add('paused');
    $('recordingText').textContent = 'Paused — click Resume to continue';
  } else {
    try { recognition?.start(); } catch(e) {}
    btn.textContent = ' Pause';
    btn.classList.remove('paused');
    $('recordingText').textContent = 'Listening... put phone on speaker';
  }
}

// ===== START LISTENING =====
async function startListening() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    alert('Speech recognition is not supported. Please use Chrome.');
    return;
  }

  // Request mic access
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    alert('Microphone access required for Call Listener.\nClick "Allow" when Chrome prompts, then try again.');
    return;
  }

  // Set up AudioContext for volume meter
  startVolumeMeter(micStream);

  // Set up speech recognition
  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    isListening = true;
    isPaused = false;
    $('toggleMic').classList.add('recording');
    $('micIcon').textContent = '';
    $('micLabel').textContent = 'Stop';
    $('recordingIndicator').style.display = 'flex';
    $('transcriptArea').style.display = 'block';
    $('transcriptControls').style.display = 'flex';
    // Show volume meter, pause button, turn legend
    const vmTrack = $('volumeMeterTrack');
    if (vmTrack) vmTrack.style.display = 'block';
    const pauseBtn = $('pauseMic');
    if (pauseBtn) pauseBtn.style.display = 'inline-block';
    const legend = $('turnLegend');
    if (legend) legend.style.display = 'flex';

    // Start silence / hold detection
    lastSpeechTime = Date.now();
    holdBannerShown = false;
    startSilenceDetection();
  };

  recognition.onresult = onSpeechResult;
  recognition.onerror = (event) => {
    if (event.error === 'no-speech') return;
    if (event.error === 'not-allowed') {
      alert('Microphone access denied. Allow it in Chrome settings.');
      stopListening();
    }
  };
  recognition.onend = () => {
    if (isListening && !isPaused) {
      try { recognition.start(); } catch(e) {}
    }
  };

  try { recognition.start(); } catch(e) { console.error('Recognition start failed:', e); }
}

// ===== STOP LISTENING =====
function stopListening() {
  isListening = false;
  isPaused = false;

  recognition?.stop();
  recognition = null;

  // Stop audio
  stopVolumeMeter();
  micStream?.getTracks().forEach(t => t.stop());
  micStream = null;

  // Stop silence detection
  clearInterval(silenceCheckInterval);
  clearTimeout(holdCheckTimeout);
  silenceCheckInterval = null;

  // Stop any readback
  stopReadAloud();

  $('toggleMic').classList.remove('recording');
  $('micIcon').textContent = '';
  $('micLabel').textContent = 'Start Listening';
  $('recordingIndicator').style.display = 'none';
  // Hide volume meter, pause button, turn legend
  const vmTrack = $('volumeMeterTrack');
  if (vmTrack) vmTrack.style.display = 'none';
  const pauseBtn = $('pauseMic');
  if (pauseBtn) { pauseBtn.style.display = 'none'; pauseBtn.textContent = ' Pause'; pauseBtn.classList.remove('paused'); }

  if (interimElement) { interimElement.remove(); interimElement = null; }
  hideHoldBanner();
}

// ===== VOLUME METER (AudioContext) =====
function startVolumeMeter(stream) {
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    const source = audioCtx.createMediaStreamSource(stream);
    source.connect(analyser);

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    const meter = $('volumeMeterBar');

    volumeMeterInterval = setInterval(() => {
      analyser.getByteFrequencyData(dataArray);
      const avg = dataArray.reduce((s, v) => s + v, 0) / dataArray.length;
      const pct = Math.min(100, (avg / 128) * 100);
      if (meter) meter.style.width = pct + '%';

      // Color: green (quiet) → yellow (talking) → red (loud)
      if (meter) {
        if (pct < 20) meter.style.background = '#00A651';
        else if (pct < 60) meter.style.background = '#EEBF12';
        else meter.style.background = '#F42615';
      }
    }, 80);
  } catch(e) {
    console.warn('AudioContext not available:', e);
  }
}

function stopVolumeMeter() {
  clearInterval(volumeMeterInterval);
  volumeMeterInterval = null;
  audioCtx?.close().catch(() => {});
  audioCtx = null;
  analyser = null;
  const meter = $('volumeMeterBar');
  if (meter) meter.style.width = '0%';
}

// ===== SILENCE DETECTION =====
function startSilenceDetection() {
  clearInterval(silenceCheckInterval);
  silenceCheckInterval = setInterval(() => {
    const silenceSecs = (Date.now() - lastSpeechTime) / 1000;

    // Show hold banner after 20 seconds of silence
    if (silenceSecs > 20 && !holdBannerShown) {
      showHoldBanner();
    }
    // Hide hold banner if speech resumed
    if (silenceSecs < 5 && holdBannerShown) {
      hideHoldBanner();
    }
  }, 2000);
}

function showHoldBanner() {
  holdBannerShown = true;
  let banner = $('holdBanner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'holdBanner';
    banner.className = 'hold-banner';
    banner.innerHTML = `
      <span class="hold-banner-icon"></span>
      <div class="hold-banner-text">
        <strong>Looks like you're on hold.</strong>
        Use this time — review your opening scripts and discounts checklist.
      </div>
      <button class="hold-banner-close" onclick="hideHoldBanner()">×</button>
    `;
    $('transcriptArea')?.before(banner);
  }
  banner.style.display = 'flex';
}

function hideHoldBanner() {
  holdBannerShown = false;
  const banner = $('holdBanner');
  if (banner) banner.style.display = 'none';
}

// ===== SPEECH RESULT HANDLER (auto-turn engine) =====
function onSpeechResult(event) {
  const scroll = $('transcriptScroll');
  let finalText = '';
  let interimText = '';

  for (let i = event.resultIndex; i < event.results.length; i++) {
    const text = event.results[i][0].transcript.trim();
    if (event.results[i].isFinal) {
      finalText += text + ' ';
    } else {
      interimText += text;
    }
  }

  // Update last speech time (for silence / hold detection)
  if (finalText || interimText) {
    lastSpeechTime = Date.now();
    hideHoldBanner();
  }

  // Show interim typing preview
  if (interimText) {
    if (!interimElement) {
      interimElement = document.createElement('div');
      interimElement.className = 'transcript-chunk interim';
      scroll.appendChild(interimElement);
    }
    interimElement.textContent = '⌛ ' + interimText;
    scroll.scrollTop = scroll.scrollHeight;
  }

  if (!finalText.trim()) return;

  // Remove interim
  if (interimElement) { interimElement.remove(); interimElement = null; }

  // ── AUTO-TURN DETECTION ──────────────────────────────────
  const speaker = classifySpeaker(finalText.trim());
  const confidenceIcon = speaker.confidence === 'high' ? '' :
                         speaker.confidence === 'med'  ? '' : '';

  const chunk = {
    id: chunkIdCounter++,
    text: finalText.trim(),
    tag: speaker.tag,
    autoTagged: true,
    confidence: speaker.confidence,
    timestamp: new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit', second:'2-digit' })
  };
  transcriptChunks.push(chunk);

  // Build DOM element — agent left, me right
  const el = document.createElement('div');
  el.id = `chunk-${chunk.id}`;
  el.className = `transcript-chunk ${speaker.tag} ${speaker.tag === 'agent' ? 'turn-left' : 'turn-right'}`;

  const tagLabel = speaker.tag === 'agent' ? ' AGENT' : ' ME';
  el.innerHTML = `
    <div class="chunk-header">
      <span class="transcript-tag">${tagLabel} · ${chunk.timestamp}</span>
      <span class="chunk-confidence" title="Speaker confidence">${confidenceIcon}</span>
      <button class="chunk-flip" title="Wrong speaker? Flip it" data-id="${chunk.id}">↔</button>
    </div>
    <div class="chunk-text">${highlightOffers(chunk.text)}</div>
  `;
  scroll.appendChild(el);
  scroll.scrollTop = scroll.scrollHeight;

  // Flip button — lets user correct a wrong auto-tag in one click
  el.querySelector('.chunk-flip').addEventListener('click', () => {
    flipChunk(chunk.id);
  });

  // ── AUTO-ANALYZE AGENT TURNS ──────────────────────────────
  if (speaker.tag === 'agent' && state.isActive) {
    $('agentMessageInput').value = chunk.text;
    processAgentMessage({
      message: chunk.text,
      source: 'voice_auto',
      timing: { voiceDetectedAt: Date.now() }
    });
    stopReadAloud(); // Stop any previous readback

    const autoLabel = document.createElement('span');
    autoLabel.className = 'transcript-auto-label';
    autoLabel.textContent = ' auto-analyzed';
    el.querySelector('.chunk-header').appendChild(autoLabel);
  }

  // Update count
  $('transcriptCount').textContent = `${transcriptChunks.length} segment${transcriptChunks.length !== 1 ? 's' : ''}`;
  lastTurnSpeaker = speaker.tag;
}

// ── SPEAKER CLASSIFIER ──────────────────────────────────────
// Returns { tag: 'agent'|'me', confidence: 'high'|'med'|'low' }
function classifySpeaker(text) {
  const lower = text.toLowerCase();
  const words = text.split(/\s+/);
  const wordCount = words.length;
  let agentScore = 0;
  let meScore = 0;

  // --- Length signals ---
  if (wordCount > 30) agentScore += 3;     // Agents monologue
  else if (wordCount > 15) agentScore += 1;
  if (wordCount < 8) meScore += 2;          // Customer gives short answers

  // --- Formal/agent vocabulary ---
  const agentPhrases = [
    'i can offer','we can','our records','at this time','unfortunately',
    'i apologize','let me check','i understand','per your policy',
    'have you considered','i see here','what i can do','best i can do',
    'looking at your account','based on your','market conditions',
    'our rates','this is our','appreciate your patience','put you on hold',
    'transfer you','speak with a supervisor','my name is','how can i help',
    'you\'ve been a valued','thank you for calling'
  ];
  const mePhrases = [
    'i want','i need','i have','i\'ve been','i\'m calling','that\'s not',
    'that\'s too','i\'ll cancel','i got a quote','progressive quoted',
    'geico quoted','state farm','they offered','i was told',
    'not acceptable','how much','can you do', 'years ago'
  ];

  agentPhrases.forEach(p => { if (lower.includes(p)) agentScore += 2; });
  mePhrases.forEach(p => { if (lower.includes(p)) meScore += 2; });

  // --- Offer patterns → very strong agent signal ---
  if (/\$\s*\d+/.test(text) && /(offer|can do|rate|discount|premium|month)/i.test(text)) {
    agentScore += 4;
  }

  // --- Question patterns ---
  if (text.trim().endsWith('?')) {
    if (wordCount < 12) meScore += 1;
    else agentScore += 1;
  }

  // --- Hold / transfer language ---
  if (/(hold|transfer|moment|supervisor|retention)/i.test(lower)) agentScore += 3;

  // --- Turn alternation prior ---
  if (lastTurnSpeaker === 'agent') meScore += 1;
  if (lastTurnSpeaker === 'me') agentScore += 1;

  let tag, confidence;
  const diff = Math.abs(agentScore - meScore);

  if (agentScore > meScore) {
    tag = 'agent';
    confidence = diff >= 4 ? 'high' : diff >= 2 ? 'med' : 'low';
  } else if (meScore > agentScore) {
    tag = 'me';
    confidence = diff >= 4 ? 'high' : diff >= 2 ? 'med' : 'low';
  } else {
    // Tie: default to alternating
    tag = lastTurnSpeaker === 'agent' ? 'me' : 'agent';
    confidence = 'low';
  }

  return { tag, confidence };
}

// Highlight $ amounts in transcript text
function highlightOffers(text) {
  const escaped = escapeHtml(text);
  return escaped.replace(
    /(\$\s*[\d,]+(?:\.\d{0,2})?)/g,
    '<strong class="chunk-offer-highlight">$1</strong>'
  );
}

// Flip a wrongly-tagged chunk
function flipChunk(id) {
  const chunk = transcriptChunks.find(c => c.id === id);
  if (!chunk) return;
  chunk.tag = chunk.tag === 'agent' ? 'me' : 'agent';

  const el = $(`chunk-${id}`);
  if (el) {
    el.className = `transcript-chunk ${chunk.tag} ${chunk.tag === 'agent' ? 'turn-left' : 'turn-right'}`;
    const tagLabel = chunk.tag === 'agent' ? ' AGENT' : ' ME';
    el.querySelector('.transcript-tag').textContent = `${tagLabel} · ${chunk.timestamp}`;
    el.querySelector('.chunk-confidence').textContent = ''; // confidence now unknown after flip
  }

  if (chunk.tag === 'agent' && state.isActive) {
    $('agentMessageInput').value = chunk.text;
    processAgentMessage({
      message: chunk.text,
      source: 'voice_retag',
      timing: { voiceDetectedAt: Date.now() }
    });
  }
}

// ===== MANUAL TAG (fallback for "Who said this?" UI) =====
function tagLastChunk(tag) {
  let targetChunk = null;
  for (let i = transcriptChunks.length - 1; i >= 0; i--) {
    if (transcriptChunks[i].confidence === 'low') {
      targetChunk = transcriptChunks[i]; break;
    }
  }
  if (!targetChunk) return;
  targetChunk.tag = tag;
  const el = $(`chunk-${targetChunk.id}`);
  if (!el) return;
  el.className = `transcript-chunk ${tag} ${tag === 'agent' ? 'turn-left' : 'turn-right'}`;
  const tagLabel = tag === 'agent' ? ' AGENT' : ' ME';
  el.querySelector('.transcript-tag').textContent = `${tagLabel} · ${targetChunk.timestamp}`;
  el.querySelector('.chunk-confidence').textContent = ''; // User confirmed = high confidence

  if (tag === 'agent' && state.isActive) {
    $('agentMessageInput').value = targetChunk.text;
    processAgentMessage({
      message: targetChunk.text,
      source: 'voice_manual_tag',
      timing: { voiceDetectedAt: Date.now() }
    });
  }
}

// ===== READ ALOUD (Web Speech Synthesis) =====
function readAloud(text) {
  stopReadAloud();
  const utter = new SpeechSynthesisUtterance(text);
  utter.rate = 0.88;   // Slightly slower for phone call clarity
  utter.pitch = 1.0;
  utter.volume = 1.0;
  // Prefer a natural-sounding voice if available
  const voices = speechSynthesis.getVoices();
  const preferred = voices.find(v =>
    v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Alex')
  );
  if (preferred) utter.voice = preferred;

  currentUtterance = utter;
  utter.onend = () => { currentUtterance = null; };
  speechSynthesis.speak(utter);
}

function stopReadAloud() {
  if (speechSynthesis.speaking) speechSynthesis.cancel();
  currentUtterance = null;
}

// ===== EXPORT / CLEAR =====
function exportTranscript() {
  if (transcriptChunks.length === 0) return;
  const cp = state.customerProfile;
  let text = ' INSURESHARK — CALL TRANSCRIPT\n' + '='.repeat(40) + '\n';
  text += `Date: ${new Date().toLocaleDateString()}\n`;
  if (cp) text += `Company: ${cp.company} | Premium: $${cp.currentPremium}/mo | Target: $${cp.targetRate}/mo\n`;
  text += '='.repeat(40) + '\n\n';

  transcriptChunks.forEach(c => {
    const who = c.tag === 'agent' ? '[AGENT]' : c.tag === 'me' ? '[ME]' : '[???]';
    text += `${c.timestamp} ${who}\n${c.text}\n\n`;
  });

  const blob = new Blob([text], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `insureshark-transcript-${new Date().toISOString().slice(0,10)}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

function clearTranscript() {
  transcriptChunks = [];
  chunkIdCounter = 0;
  lastTurnSpeaker = null;
  $('transcriptScroll').innerHTML = '';
  $('tagButtons').style.display = 'none';
  $('transcriptCount').textContent = '0 segments';
  hideHoldBanner();
}

function handleQuickType(type) {
  const cp = state.customerProfile;
  if (!cp) return;
  const input = $('agentMessageInput');
  const messages = {
    'offered': 'The agent offered me a $____ discount on my premium.',
    'no': 'The agent said they cannot lower my rate any further and this is the best they can do.',
    'best': 'The agent said "this is our best available rate" and there are no other discounts to apply.',
    'hold': 'The agent put me on hold to check with their supervisor about additional discounts.',
    'transfer': 'The agent transferred me to the retention or loyalty department.',
    'coverage': 'The agent suggested reducing my coverage or increasing my deductible to lower my premium.'
  };
  input.value = messages[type] || '';
  if (type === 'offered') {
    input.focus();
    // Select the ____ placeholder for easy replacement
    const start = input.value.indexOf('____');
    if (start > -1) input.setSelectionRange(start, start + 4);
  } else {
    processAgentMessage({ source: 'quick_type' });
  }
}

// ===== PLAYBOOK =====
function initPlaybook() {
  $('goToSetupFromPlaybook').addEventListener('click', () => {
    $$('.tab').forEach(t => t.classList.remove('active'));
    $$('.tab-content').forEach(p => p.classList.remove('active'));
    $('tabSetup').classList.add('active');
    $('setupPanel').classList.add('active');
  });

  $('printPlaybook').addEventListener('click', () => window.print());
  $('copyPlaybook').addEventListener('click', copyEntirePlaybook);

  // Copy buttons inside playbook script blocks
  document.addEventListener('click', e => {
    if (e.target.classList.contains('playbook-script-copy')) {
      const block = e.target.closest('.playbook-script-block');
      const text = block.querySelector('.playbook-script-text').textContent;
      navigator.clipboard.writeText(text);
      e.target.textContent = ' Copied';
      setTimeout(() => e.target.textContent = 'Copy', 1500);
    }
  });
}

function generatePlaybook() {
  if (!state.customerProfile) return;
  const cp = state.customerProfile;
  const vars = getTemplateVars();
  const type = cp.insuranceType || 'auto';
  const typeLabel = getInsuranceTypeLabel(type);
  const safeCp = {
    currentPremium: escapeHtml(cp.currentPremium),
    targetRate: escapeHtml(cp.targetRate),
    competitor: escapeHtml(cp.competitor),
    competitorRate: escapeHtml(cp.competitorRate),
    yearsAsCustomer: escapeHtml(cp.yearsAsCustomer),
    claimsCount: escapeHtml(cp.claimsCount)
  };

  // Show playbook active view
  $('playbookInactive').style.display = 'none';
  $('playbookActive').style.display = 'block';

  // 1. Profile Summary
  $('pbProfileSummary').innerHTML = `
    <div class="playbook-profile-grid">
      <div class="playbook-profile-item">
        <div class="playbook-profile-label">Current Premium</div>
        <div class="playbook-profile-value highlight">$${safeCp.currentPremium}/mo</div>
      </div>
      <div class="playbook-profile-item">
        <div class="playbook-profile-label">Your Target</div>
        <div class="playbook-profile-value target">$${safeCp.targetRate}/mo</div>
      </div>
      <div class="playbook-profile-item">
        <div class="playbook-profile-label">Competitor Quote</div>
        <div class="playbook-profile-value">${safeCp.competitor}: $${safeCp.competitorRate}/mo</div>
      </div>
      <div class="playbook-profile-item">
        <div class="playbook-profile-label">Your Leverage</div>
        <div class="playbook-profile-value">${safeCp.yearsAsCustomer}yr · ${safeCp.claimsCount} claims</div>
      </div>
    </div>
  `;

  // 2. Opening Scripts
  $('pbOpeningScript').innerHTML = makeScriptBlock(' Polite but Firm',
    `Hi, I'm calling about my ${typeLabel} policy. I've been a customer for ${vars.years} years with ${vars.claims} claims, and I was surprised to see my premium jump to $${vars.currentPremium}/month. I'd like to discuss getting a rate that reflects my loyalty and clean record. I'm looking at something closer to $${vars.targetRate}/month.`
  ) + makeScriptBlock(' Assertive',
    `Hi, I need to talk about my ${typeLabel} premium immediately. It's gone up to $${vars.currentPremium}/month and frankly, I'm not happy. I've already gotten quotes — ${vars.competitor} offered me $${vars.competitorRate}/month for the SAME coverage. I'm giving you one chance to match or beat it.`
  ) + makeScriptBlock(' Nuclear',
    `Hi, I'm calling to cancel my ${typeLabel} policy. My rate of $${vars.currentPremium}/month is unacceptable after ${vars.years} years of loyalty and zero claims. I have a quote from ${vars.competitor} for $${vars.competitorRate}/month right here. Transfer me to retention or give me a reason to stay in the next 60 seconds.`
  );

  // 3. Weak Offer Counters
  $('pbWeakOffer').innerHTML = makeScriptBlock('If they offer less than 10%',
    `That's not even close. A small discount is insulting for a ${vars.years}-year customer with ${vars.claims} claims. I'm looking at $${vars.targetRate}/month — that's where my competitors are. You need to come down significantly or I'm switching today. Go talk to your manager if you need to.`
  ) + makeScriptBlock('If they offer 10-20%',
    `We're moving in the right direction, but I still have a quote for $${vars.competitorRate}/month from ${vars.competitor}. I need you to close the gap completely or I have no reason to stay. What other discounts can you apply?`
  ) + makeScriptBlock('If they offer 20-30%',
    `Getting closer. Before I consider this, stack every remaining discount — autopay, paperless, loyalty, multi-policy, everything. What does the rate look like with ALL of those applied? And I need this locked in for the full term, in writing.`
  );

  // 4. Objection Destroyers
  $('pbObjections').innerHTML = makeScriptBlock('"That\'s our best rate"',
    `No offense, but that's the oldest line in insurance. "Best rate" is never true. I know for a FACT that retention departments, supervisor overrides, and loyalty programs exist. ${vars.competitor} is quoting me $${vars.competitorRate}. Either you match it, get someone who can, or process my cancellation. Those are my three options.`
  ) + makeScriptBlock('"Market conditions / rates went up for everyone"',
    `"Market conditions" is not an answer. I want SPECIFIC factors on MY account that justify this increase. My record hasn't changed. My claims count is zero. My credit is good. Give me the actual actuarial reason, or admit this is a blanket increase that doesn't reflect MY risk — because if it is, that's exactly what state regulators want to hear about.`
  ) + makeScriptBlock('"I can\'t go any lower at my level"',
    `I hear that a lot. Let me be direct: competing carriers are offering me $${vars.competitorRate}/month. If you can't do better, transfer me to your retention department RIGHT NOW. They have different pricing tools and I know it.`
  );

  // 5. Escalation
  $('pbEscalation').innerHTML = makeScriptBlock('Request Supervisor',
    `I appreciate your help, but we've hit a wall. I need to speak with a supervisor or retention specialist who has authority to adjust my rate. I've been a loyal customer for ${vars.years} years and I'm about to leave over this. Please transfer me now.`
  ) + makeScriptBlock('Invoke Regulatory Rights',
    `I'd like to understand the specific rating factors that led to this increase. As a policyholder in ${cp.state || 'my state'}, I'm entitled to an explanation. If this rate isn't justified by my individual risk profile, I'll be filing a complaint with the state insurance commissioner's office.`
  );

  // 6. Nuclear
  $('pbNuclear').innerHTML = makeScriptBlock(' The Cancellation Card',
    `Let me make this very clear. I am canceling this policy TODAY if you can't match $${vars.competitorRate}/month. I have ${vars.competitor}'s quote pulled up right now and I'm ready to sign. You have 60 seconds to either get me to retention, get a supervisor override, or I'm done. ${vars.years} years of loyalty, zero claims — and THIS is how you treat me? Process the cancellation.`
  );

  // 7. Accept & Lock
  $('pbAccept').innerHTML = makeScriptBlock(' Lock It Down (say this BEFORE hanging up)',
    `Before I confirm: EVERY coverage limit, deductible, and rider stays EXACTLY the same — no changes, no reductions, nothing removed. I want a written confirmation email with the new rate effective immediately, a confirmation number, and I want this rate guaranteed for the full policy term. Can you confirm all of that right now?`
  );

  // 8. Discounts
  const discounts = INSURANCE_DISCOUNTS[type] || INSURANCE_DISCOUNTS.auto;
  $('pbDiscounts').innerHTML = discounts.map(d =>
    `<div class="playbook-discount-item">
      <span class="playbook-discount-name"> ${escapeHtml(d.name)}</span>
      <span class="playbook-discount-savings">${escapeHtml(d.avgSavings)}</span>
    </div>`
  ).join('');
}

function makeScriptBlock(label, text) {
  const safeLabel = escapeHtml(label);
  const safeScript = escapeHtml(text);
  return `
    <div class="playbook-script-block">
      <button class="playbook-script-copy">Copy</button>
      <div class="playbook-script-label">${safeLabel}</div>
      <div class="playbook-script-text">${safeScript}</div>
    </div>
  `;
}

function copyEntirePlaybook() {
  const sections = $$('#playbookContent .playbook-script-text');
  let fullText = ' INSURESHARK CALL PLAYBOOK\n';
  fullText += '='.repeat(40) + '\n\n';

  // Profile
  const cp = state.customerProfile;
  if (cp) {
    fullText += `CURRENT: $${cp.currentPremium}/mo | TARGET: $${cp.targetRate}/mo | COMPETITOR: ${cp.competitor} @ $${cp.competitorRate}/mo\n`;
    fullText += `LEVERAGE: ${cp.yearsAsCustomer}yr customer, ${cp.claimsCount} claims\n\n`;
  }

  // All scripts
  const sectionTitles = ['OPENING SCRIPTS', 'WEAK OFFER COUNTERS', 'OBJECTION DESTROYERS', 'ESCALATION', 'NUCLEAR OPTION', 'ACCEPTANCE'];
  let titleIdx = 0;
  const allBlocks = $$('#playbookContent .playbook-script-block');
  const sectionBodies = $$('#playbookContent .playbook-section-body');

  sectionBodies.forEach((body, i) => {
    if (i === 0) return; // skip profile
    if (i <= sectionTitles.length) {
      fullText += `--- ${sectionTitles[i-1]} ---\n`;
    }
    body.querySelectorAll('.playbook-script-block').forEach(block => {
      const label = block.querySelector('.playbook-script-label')?.textContent || '';
      const text = block.querySelector('.playbook-script-text')?.textContent || '';
      fullText += `[${label}]\n${text}\n\n`;
    });
    // Discounts
    body.querySelectorAll('.playbook-discount-item').forEach(item => {
      fullText += ` ${item.querySelector('.playbook-discount-name')?.textContent?.replace(' ', '')} (${item.querySelector('.playbook-discount-savings')?.textContent})\n`;
    });
  });

  navigator.clipboard.writeText(fullText);
  const btn = $('copyPlaybook');
  btn.textContent = ' Copied!';
  setTimeout(() => btn.textContent = ' Copy All', 2000);
}

function showOpeningMoves() {
  const vars = getTemplateVars();
  const type = state.customerProfile?.insuranceType || 'auto';
  const typeLabel = getInsuranceTypeLabel(type);

  const openingMoves = [
    {
      text: fillTemplate(`Hi, I'm contacting you about my ${typeLabel} policy renewal. I've been a customer for {years} years with {claims} claims, and I was SHOCKED to see my premium jump to $\{currentPremium}/month. That's unacceptable for someone with my track record. I need this resolved today — I want a rate that reflects my loyalty and clean history, not a generic price hike.`, vars),
      intensity: 5, tactic: 'loyalty_play', label: ' Open with Loyalty'
    },
    {
      text: fillTemplate(`Hi, I need to talk about my ${typeLabel} premium immediately. It's gone up to $\{currentPremium}/month and frankly, I'm insulted. I've already gotten quotes — {competitor} offered me $\{competitorRate}/month for the SAME coverage. I'm giving you one chance to match or beat it before I switch today.`, vars),
      intensity: 8, tactic: 'competitor_card', label: '🃏 Open with Competitors'
    },
    {
      text: fillTemplate(`Hi, I'm calling to cancel my ${typeLabel} policy. My rate of $\{currentPremium}/month is a ripoff after {years} years of loyalty and zero claims. I have a quote from {competitor} for $\{competitorRate}/month sitting right here. Transfer me to retention or give me a reason to stay in the next 60 seconds.`, vars),
      intensity: 10, tactic: 'cancellation_bluff', label: ' Open NUCLEAR'
    }
  ];

  renderResponses(openingMoves);
  updateSharkTip();
}

function getInsuranceTypeLabel(type) {
  const labels = {
    auto: 'auto insurance', home: 'homeowners insurance', renters: 'renters insurance',
    life: 'life insurance', health: 'health insurance', umbrella: 'umbrella insurance',
    condo: 'condo insurance', motorcycle: 'motorcycle insurance', boat: 'boat insurance',
    business: 'business insurance'
  };
  return labels[type] || 'insurance';
}

function processAgentMessage(options = {}) {
  const input = $('agentMessageInput');
  const opts = typeof options === 'string' ? { message: options } : options;
  const message = safeText(opts.message ?? input?.value).trim();
  if (!message) return;

  if (opts.clearInput !== false && input) {
    input.value = '';
  }

  const source = safeText(opts.source, opts.message ? 'programmatic' : 'manual');
  const task = {
    id: ++analysisTaskSeq,
    message,
    source,
    timing: buildTimingContext(source, opts.timing),
    enqueuedAt: Date.now(),
    localPrepared: false,
    localAnalysis: null,
    latencyRecorded: false
  };

  latestQueuedTaskId = task.id;
  enqueueAnalysisTask(task);
  saveState();
}

function buildTimingContext(source, timing = {}) {
  const toMillis = value => {
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  };

  const now = Date.now();
  return {
    source,
    contentCapturedAt: toMillis(timing?.contentCapturedAt),
    backgroundReceivedAt: toMillis(timing?.backgroundReceivedAt),
    backgroundRelayedAt: toMillis(timing?.backgroundRelayedAt),
    relayStoredAt: toMillis(timing?._ts),
    sidepanelReceivedAt: toMillis(timing?.sidepanelReceivedAt) || now,
    manualInputAt: source === 'manual' ? now : toMillis(timing?.manualInputAt),
    voiceDetectedAt: toMillis(timing?.voiceDetectedAt)
  };
}

function enqueueAnalysisTask(task) {
  const queuedBehindActive = Boolean(activeAnalysisTask);
  primeLocalFallback(task, { queued: queuedBehindActive });

  if (queuedBehindActive) {
    pendingLatestTask = task; // latest-message wins
    return;
  }

  runAnalysisTask(task).catch(err => {
    console.error('Analysis task failed:', err);
  });
}

function resetAnalysisPipeline() {
  activeAnalysisTask = null;
  pendingLatestTask = null;
  latestQueuedTaskId = 0;
}

async function runAnalysisTask(task) {
  activeAnalysisTask = task;
  task.startedAt = Date.now();
  primeLocalFallback(task, { queued: false });

  try {
    if (state.geminiActive && gemini.isReady) {
      await processWithGemini(task);
    }
  } finally {
    if (!task.latencyRecorded) {
      recordLatencySample(task, null, false);
    }

    activeAnalysisTask = null;
    const nextTask = pendingLatestTask;
    pendingLatestTask = null;
    if (nextTask) {
      runAnalysisTask(nextTask).catch(err => {
        console.error('Queued analysis task failed:', err);
      });
    }
    saveState();
  }
}

function primeLocalFallback(task, { queued = false } = {}) {
  if (task.localPrepared) return;
  task.localPrepared = true;
  task.localQueued = queued;

  state.conversationHistory.push({
    role: 'agent',
    message: task.message,
    timestamp: Date.now(),
    phase: state.currentPhase,
    source: task.source
  });

  const analysis = analyzeMessage(task.message);
  task.localAnalysis = analysis;
  task.localRenderedAt = Date.now();

  showAnalysis(analysis);
  renderResponses(generateResponses(analysis));

  const analysisBadges = $('analysisBadges');
  if (analysisBadges) {
    analysisBadges.prepend(makeBadge(queued ? 'negative' : 'neutral', queued ? 'Queued latest turn' : 'Instant Local'));
    if (state.geminiActive && gemini.isReady) {
      analysisBadges.appendChild(makeBadge('ai-badge', queued ? 'AI waiting for current turn...' : 'AI refining...'));
    }
  }
  $('analysisResults').style.display = 'block';

  applyOfferFromAnalysis(task, analysis);
  updateSharkTip(analysis);
  if (analysis.shouldAdvance) {
    $('advancePhase').style.animation = 'glow 1s infinite';
  }
}

function applyOfferFromAnalysis(task, analysis) {
  if (!analysis?.containsOffer || !Number.isFinite(Number(analysis.offerAmount))) return;
  const offerAmount = Number(analysis.offerAmount);
  const duplicate = state.offersReceived.some(offer =>
    offer.taskId === task.id ||
    (offer.amount === offerAmount && offer.message === task.message)
  );
  if (duplicate) return;

  state.offersReceived.push({
    amount: offerAmount,
    message: task.message,
    timestamp: Date.now(),
    phase: state.currentPhase,
    taskId: task.id,
    source: task.source
  });

  const evaluation = evaluateDeal(offerAmount);
  showDealEval(evaluation);
  updateScoreboard();
}

function recordLatencySample(task, aiPerf = null, aiApplied = false) {
  const doneAt = Date.now();
  const candidates = [
    task.timing?.contentCapturedAt,
    task.timing?.voiceDetectedAt,
    task.timing?.manualInputAt,
    task.timing?.backgroundReceivedAt,
    task.timing?.backgroundRelayedAt,
    task.enqueuedAt
  ].filter(v => typeof v === 'number');
  const originAt = candidates.length > 0 ? Math.min(...candidates) : task.enqueuedAt;

  const sample = {
    id: task.id,
    source: task.source,
    e2eMs: Math.max(0, doneAt - originAt),
    queueWaitMs: Math.max(0, (task.startedAt || doneAt) - task.enqueuedAt),
    localMs: task.localRenderedAt ? Math.max(0, task.localRenderedAt - (task.startedAt || task.enqueuedAt)) : null,
    aiMs: task.aiStartedAt && task.aiCompletedAt ? Math.max(0, task.aiCompletedAt - task.aiStartedAt) : null,
    workerMs: Number(aiPerf?.workerMs) || null,
    geminiMs: Number(aiPerf?.geminiMs) || null,
    targetMs: LATENCY_TARGET_MS,
    targetMet: Math.max(0, doneAt - originAt) <= LATENCY_TARGET_MS,
    aiApplied
  };

  perfStats.samples.push(sample);
  if (perfStats.samples.length > MAX_PERF_SAMPLES) {
    perfStats.samples.splice(0, perfStats.samples.length - MAX_PERF_SAMPLES);
  }

  const sorted = perfStats.samples.map(s => s.e2eMs).sort((a, b) => a - b);
  const p95Index = sorted.length ? Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95)) : 0;
  perfStats.p95Ms = sorted.length ? sorted[p95Index] : null;

  state.runtimePerf = {
    targetMs: LATENCY_TARGET_MS,
    sampleCount: perfStats.samples.length,
    p95Ms: perfStats.p95Ms,
    last: sample
  };

  const level = sample.targetMet ? 'debug' : 'warn';
  console[level](
    `[InsureShark][Perf] source=${sample.source} e2e=${sample.e2eMs}ms queue=${sample.queueWaitMs}ms ai=${sample.aiMs ?? 'n/a'}ms p95=${perfStats.p95Ms ?? 'n/a'}ms`
  );

  task.latencyRecorded = true;
  return sample;
}

function appendLatencyBadges(container, sample) {
  if (!container || !sample) return;
  container.appendChild(makeBadge(sample.targetMet ? 'positive' : 'negative', `Latency ${sample.e2eMs}ms`));
  if (Number.isFinite(sample.aiMs)) {
    container.appendChild(makeBadge('neutral', `AI ${sample.aiMs}ms`));
  }
  if (Number.isFinite(sample.workerMs)) {
    container.appendChild(makeBadge('neutral', `Worker ${sample.workerMs}ms`));
  }
  if (Number.isFinite(perfStats.p95Ms)) {
    container.appendChild(makeBadge(
      perfStats.p95Ms <= LATENCY_TARGET_MS ? 'positive' : 'negative',
      `P95 ${perfStats.p95Ms}ms`
    ));
  }
}

async function processWithGemini(task) {
  const list = $('responsesList');
  const analysisBadges = $('analysisBadges');
  if (analysisBadges) {
    analysisBadges.appendChild(makeBadge('ai-badge', 'AI analyzing...'));
  }
  $('analysisResults').style.display = 'block';

  try {
    task.aiStartedAt = Date.now();
    const phaseName = PHASES[state.currentPhase]?.name || state.currentPhase;
    const result = await gemini.analyze(task.message, phaseName, {
      requestId: task.id,
      source: task.source,
      timing: task.timing
    });
    task.aiCompletedAt = Date.now();

    const stale = task.id !== latestQueuedTaskId;
    const latencySample = recordLatencySample(task, result._perf, !stale);
    if (stale) {
      return; // Latest turn already rendered; drop stale AI output.
    }

    // Show agent tactic analysis
    clearElement(analysisBadges);
    analysisBadges.appendChild(makeBadge('ai-badge', 'AI Powered'));
    analysisBadges.appendChild(makeBadge('negative', result.agentTactic));
    analysisBadges.appendChild(
      makeBadge(
        result.threatLevel > 6 ? 'negative' : result.threatLevel > 3 ? 'neutral' : 'positive',
        `Threat: ${result.threatLevel}/10`
      )
    );
    appendLatencyBadges(analysisBadges, latencySample);

    // Show insider tip
    if (result.insiderTip || result.agentTacticExplain) {
      $('sharkTip').querySelector('.shark-tip-text').textContent = result.insiderTip || result.agentTacticExplain;
    }

    // Render AI-generated responses (replacing instant local responses)
    const responses = result.responses.map((r) => ({
      label: `${getIntensityIcon(r.intensity)} ${r.name}`,
      text: r.script,
      intensity: r.effectiveness,
      tactic: r.intensity
    }));
    renderResponses(responses);

    // Show discounts to ask
    if (result.discountsToAsk && result.discountsToAsk.length > 0) {
      result.discountsToAsk.forEach(discount => {
        analysisBadges.appendChild(makeBadge('positive', discount));
      });
    }

    // Show next move advice
    if (result.nextMove) {
      const nextMoveEl = document.createElement('div');
      nextMoveEl.className = 'ai-next-move';
      const label = document.createElement('span');
      label.className = 'ai-next-move-label';
      label.textContent = ' Next Move:';
      nextMoveEl.appendChild(label);
      nextMoveEl.appendChild(document.createTextNode(` ${result.nextMove}`));
      list.appendChild(nextMoveEl);
    }
  } catch (err) {
    task.aiCompletedAt = Date.now();
    const latencySample = recordLatencySample(task, null, false);
    if (task.id !== latestQueuedTaskId) return;

    console.error('Gemini analysis failed:', err);
    clearElement(analysisBadges);
    analysisBadges.appendChild(makeBadge('negative', `AI Error: ${err.message}`));
    analysisBadges.appendChild(makeBadge('neutral', 'Using instant local fallback'));
    appendLatencyBadges(analysisBadges, latencySample);

    // Keep local fallback on screen; refresh only if missing.
    if (!task.localPrepared || !task.localAnalysis) {
      const analysis = analyzeMessage(task.message);
      renderResponses(generateResponses(analysis));
      updateSharkTip(analysis);
    }
  }
}

function getIntensityIcon(intensity) {
  switch (intensity) {
    case 'polite': return '';
    case 'firm': return '';
    case 'aggressive': return '';
    default: return '';
  }
}

function analyzeMessage(message) {
  const lower = message.toLowerCase();
  const analysis = {
    containsOffer: false,
    offerAmount: null,
    isObjection: false,
    objectionType: null,
    isPositive: false,
    isDeflection: false,
    shouldAdvance: false,
    keywords: []
  };

  // Detect dollar amounts — smart parsing to distinguish discount vs rate
  const match = message.match(/\$\s*(\d+(?:,\d{3})*(?:\.\d{2})?)/);
  if (match) {
    const rawAmount = parseFloat(match[1].replace(/,/g, ''));
    const cp = state.customerProfile;
    
    // Check if this is a "discount off" rather than a final rate
    // Look for context words near the dollar amount
    const discountPatterns = /(?:discount|off|save|saving|reduce|reduction|credit|lower by|knock off|take off|cut|decrease by)\b/i;
    const ratePatterns = /(?:new (?:rate|premium|price)|(?:rate|premium|price) (?:of|would be|will be|is)|per month|\/month|\/mo|monthly)/i;
    
    const isDiscountContext = discountPatterns.test(lower);
    const isRateContext = ratePatterns.test(lower);
    
    if (isDiscountContext && !isRateContext && cp && rawAmount < cp.currentPremium * 0.5) {
      // This looks like a discount amount — convert to new rate
      analysis.containsOffer = true;
      analysis.offerAmount = cp.currentPremium - rawAmount;
      analysis.isDiscountOff = true;
      analysis.discountAmount = rawAmount;
      analysis.keywords.push(`$${rawAmount} discount detected → new rate $${analysis.offerAmount}`);
    } else if (rawAmount > 0) {
      // Treat as a direct rate offer
      // But sanity check: if way too low (under $20), probably not a rate
      if (rawAmount < 20 && cp && cp.currentPremium > 50) {
        // Likely a discount amount even without context words
        analysis.containsOffer = true;
        analysis.offerAmount = cp.currentPremium - rawAmount;
        analysis.isDiscountOff = true;
        analysis.discountAmount = rawAmount;
        analysis.keywords.push(`$${rawAmount} interpreted as discount → new rate $${analysis.offerAmount}`);
      } else {
        analysis.containsOffer = true;
        analysis.offerAmount = rawAmount;
      }
    }
  }

  // Detect percentage
  const pctMatch = message.match(/(\d+(?:\.\d+)?)\s*%/);
  if (pctMatch) analysis.keywords.push(`${pctMatch[1]}% mentioned`);

  // Detect objection patterns
  if (/(?:can'?t|cannot|unable|unfortunately|not able|not possible)/i.test(message)) {
    analysis.isObjection = true; analysis.objectionType = 'cant_do'; analysis.keywords.push('limitation');
  }
  if (/(?:already|best|lowest|can'?t go lower|rock bottom)/i.test(message)) {
    analysis.isObjection = true; analysis.objectionType = 'already_best'; analysis.keywords.push('best rate claim');
  }
  if (/(?:coverage|protection|risk|expose|vulnerable)/i.test(message)) {
    analysis.objectionType = 'coverage_warning'; analysis.keywords.push('coverage concern');
  }
  if (/(?:market|industry|across the board|everyone|standard)/i.test(message)) {
    analysis.isDeflection = true; analysis.keywords.push('deflection');
  }
  if (/(?:i can offer|we can do|discount|reduce|lower|savings?|special|exception)/i.test(message)) {
    analysis.isPositive = true; analysis.keywords.push('positive signal');
  }
  if (/(?:transfer|supervisor|manager|specialist|retention)/i.test(message)) {
    analysis.keywords.push('escalation opportunity');
  }

  // Phase advancement triggers
  const agentMsgsInPhase = state.conversationHistory.filter(m => m.role === 'agent' && m.phase === state.currentPhase).length;
  if (state.currentPhase === 'OPENING' && agentMsgsInPhase >= 2) analysis.shouldAdvance = true;
  if (state.currentPhase === 'INFORMATION' && (analysis.isDeflection || agentMsgsInPhase >= 3)) analysis.shouldAdvance = true;

  return analysis;
}

function generateResponses(analysis) {
  const responses = [];
  const vars = getTemplateVars();
  const availableTactics = getTacticsForPhase(state.currentPhase).filter(t => !state.tacticsUsed.includes(t.id));

  // Counter offer responses — MORE AGGRESSIVE
  if (analysis.containsOffer) {
    const cp = state.customerProfile;
    const offeredRate = analysis.offerAmount;
    const savingsPct = ((cp.currentPremium - offeredRate) / cp.currentPremium * 100);

    if (savingsPct < 10) {
      responses.push({
        text: `That's not even close. A ${savingsPct.toFixed(0)}% reduction is insulting for a ${vars.years}-year customer with ${vars.claims} claims. I'm looking at $${vars.targetRate}/month — that's where my competitors are. You need to come down at LEAST another $${Math.round(offeredRate - vars.targetRate)} or I'm switching today. Go talk to your manager if you need to.`,
        intensity: 10, tactic: 'counter_offer', label: ' Reject Hard'
      });
    } else if (savingsPct < 20) {
      responses.push({
        text: `We're moving in the right direction, but I still have a quote for $${vars.competitorRate}/month from ${vars.competitor}. You're still $${Math.round(offeredRate - vars.competitorRate)} above them. I need you to close that gap completely or I have no reason to stay. What else can you apply?`,
        intensity: 8, tactic: 'squeeze', label: ' Push Harder'
      });
    } else if (savingsPct < 30) {
      responses.push({
        text: `Getting closer. Before I consider this, stack every remaining discount — autopay, paperless, loyalty, multi-policy, defensive driving — everything. What does the rate look like with ALL of those applied? And I need this locked in for the full term, in writing.`,
        intensity: 6, tactic: 'squeeze_more', label: ' Squeeze Every Dollar'
      });
    } else {
      responses.push({
        text: `That works. Before I confirm: EVERY coverage limit, deductible, and rider stays EXACTLY the same — no changes, no reductions, nothing removed. I want a written confirmation email with the new rate effective immediately, and I want this rate guaranteed for the full policy term. Confirm all of that.`,
        intensity: 2, tactic: 'accept', label: ' Accept & Lock In'
      });
    }
  }

  // Counter objection responses — RUTHLESS
  if (analysis.isObjection) {
    const counters = {
      'cant_do': { text: `I hear that a lot. Let me be direct: I've been a loyal customer for ${vars.years} years, I have zero claims, and competing carriers are offering me $${vars.competitorRate}/month. If you can't do better, transfer me to your retention department RIGHT NOW. They have different pricing tools and I know it.`, intensity: 9, tactic: 'escalation_request', label: ' Force Escalation' },
      'already_best': { text: `No offense, but that's the oldest line in insurance. "Best rate" is never true. I know for a FACT that retention departments, supervisor overrides, and loyalty programs exist. ${vars.competitor} is quoting me $${vars.competitorRate}. Either you match it, get someone who can, or process my cancellation. Those are the three options.`, intensity: 10, tactic: 'competitor_pressure', label: ' Call Their Bluff' },
      'coverage_warning': { text: `Stop. I did NOT ask to reduce coverage — don't try to redirect this. I want the SAME coverage at a FAIR price. My risk profile is the same. My record is clean. The only thing that changed is how much you're charging me. Fix the price, not my coverage.`, intensity: 8, tactic: 'redirect', label: ' Shut Down Redirect' }
    };
    if (counters[analysis.objectionType]) responses.push(counters[analysis.objectionType]);
  }

  // Deflection counter — AGGRESSIVE
  if (analysis.isDeflection) {
    responses.push({
      text: `"Market conditions" is not an answer. I want SPECIFIC factors on MY account that justify this increase. My driving record hasn't changed. My claims count is zero. My credit is good. Give me the actual actuarial reason, or admit this is a blanket increase that doesn't reflect my individual risk — because if it is, that's exactly what state regulators want to hear about.`,
      intensity: 9, tactic: 'demand_specifics', label: ' Destroy the Deflection'
    });
  }

  // Phase-appropriate tactics
  for (const tactic of availableTactics.slice(0, 3)) {
    const templateType = analysis.isObjection ? 'followUp' : 'opening';
    const templates = tactic.templates[templateType];
    if (templates && templates.length > 0) {
      const template = templates[Math.floor(Math.random() * templates.length)];
      responses.push({
        text: fillTemplate(template, vars),
        intensity: tactic.intensity,
        tactic: tactic.id,
        label: `${tactic.icon} ${tactic.name}`
      });
    }
  }

  // Sort by intensity and limit
  responses.sort((a, b) => b.intensity - a.intensity);
  return responses.slice(0, 3);
}

function evaluateDeal(offeredRate) {
  const cp = state.customerProfile;
  const currentPremium = cp.currentPremium;
  const targetRate = cp.targetRate;
  const monthlySavings = currentPremium - offeredRate;
  const annualSavings = monthlySavings * 12;
  const savingsPercent = (monthlySavings / currentPremium) * 100;
  const targetMet = offeredRate <= targetRate;

  let score = 0;
  const details = [];

  // Savings scoring (0-40)
  if (savingsPercent >= 30) { score += 40; details.push({ icon: '', text: `${savingsPercent.toFixed(1)}% savings — exceptional` }); }
  else if (savingsPercent >= 20) { score += 32; details.push({ icon: '', text: `${savingsPercent.toFixed(1)}% savings — great` }); }
  else if (savingsPercent >= 15) { score += 25; details.push({ icon: '', text: `${savingsPercent.toFixed(1)}% savings — good` }); }
  else if (savingsPercent >= 10) { score += 18; details.push({ icon: '', text: `${savingsPercent.toFixed(1)}% savings — moderate` }); }
  else if (savingsPercent >= 5) { score += 10; details.push({ icon: '', text: `${savingsPercent.toFixed(1)}% savings — weak` }); }
  else { score += 0; details.push({ icon: '', text: `${savingsPercent.toFixed(1)}% — barely a discount` }); }

  // Target scoring (0-30)
  if (targetMet) { score += 30; details.push({ icon: '', text: `Meets your target of $${targetRate}/mo!` }); }
  else { const diff = offeredRate - targetRate; score += Math.max(0, 15 - diff); details.push({ icon: '', text: `$${diff.toFixed(0)} above your target` }); }

  // Competitor scoring (0-20)
  if (cp.competitorRate) {
    if (offeredRate <= cp.competitorRate) { score += 20; details.push({ icon: '', text: `Beats competitor rate!` }); }
    else { const gap = offeredRate - cp.competitorRate; score += Math.max(0, 12 - gap); details.push({ icon: '', text: `$${gap.toFixed(0)} more than competitor` }); }
  } else { score += 10; }

  // Trend bonus (0-10)
  if (state.offersReceived.length > 0) {
    const lastOffer = state.offersReceived[state.offersReceived.length - 1].amount;
    if (offeredRate < lastOffer) { score += 10; details.push({ icon: '', text: `Dropped $${(lastOffer - offeredRate).toFixed(0)} from last offer!` }); }
  } else { score += 5; }

  let verdict, color, icon, action;
  if (score >= 80) { verdict = 'ACCEPT'; color = '#00E676'; icon = ''; action = 'Strong deal! Lock it in — but verify coverage first.'; }
  else if (score >= 60) { verdict = 'CONSIDER'; color = '#FFD93D'; icon = ''; action = 'Decent. Try one more push before accepting.'; }
  else if (score >= 35) { verdict = 'PUSH'; color = '#FF6B35'; icon = ''; action = 'Not good enough. Escalate or use competitor card.'; }
  else { verdict = 'REJECT'; color = '#FF1744'; icon = ''; action = 'Insulting. Escalate immediately.'; }

  return { score, verdict, color, icon, action, details, monthlySavings, annualSavings, savingsPercent, offeredRate };
}

// ===== RENDERING =====
function renderResponses(responses) {
  const list = $('responsesList');
  clearElement(list);

  responses.forEach((resp, i) => {
    const card = document.createElement('div');
    card.className = 'response-card';
    card.style.animationDelay = `${i * 0.1}s`;

    const header = document.createElement('div');
    header.className = 'response-header';

    const label = document.createElement('span');
    label.className = 'response-label';
    label.textContent = safeText(resp.label);
    header.appendChild(label);

    const intensityWrap = document.createElement('div');
    intensityWrap.className = 'response-intensity';
    for (let j = 0; j < 10; j++) {
      const bar = document.createElement('div');
      bar.className = `intensity-bar ${j < Number(resp.intensity || 0) ? 'filled' : ''}`.trim();
      intensityWrap.appendChild(bar);
    }
    header.appendChild(intensityWrap);

    const text = document.createElement('div');
    text.className = 'response-text';
    text.textContent = safeText(resp.text);

    const actions = document.createElement('div');
    actions.className = 'response-actions';

    const copyBtn = document.createElement('button');
    copyBtn.className = 'btn-copy';
    copyBtn.dataset.text = encodeURIComponent(safeText(resp.text));
    copyBtn.textContent = ' Copy';

    const readBtn = document.createElement('button');
    readBtn.className = 'btn-read-aloud';
    readBtn.dataset.text = encodeURIComponent(safeText(resp.text));
    readBtn.textContent = ' Read';

    const useBtn = document.createElement('button');
    useBtn.className = 'btn-use';
    useBtn.dataset.tactic = safeText(resp.tactic, 'custom');
    useBtn.dataset.text = encodeURIComponent(safeText(resp.text));
    useBtn.textContent = ' I Used This';

    actions.append(copyBtn, readBtn, useBtn);
    card.append(header, text, actions);

    list.appendChild(card);
  });

  // Attach copy handlers
  list.querySelectorAll('.btn-copy').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const text = decodeURIComponent(e.target.dataset.text);
      try {
        await navigator.clipboard.writeText(text);
        e.target.textContent = ' Copied!';
        e.target.classList.add('copied');
        setTimeout(() => { e.target.textContent = ' Copy'; e.target.classList.remove('copied'); }, 2000);
      } catch {
        // Fallback
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        e.target.textContent = ' Copied!';
        setTimeout(() => { e.target.textContent = ' Copy'; }, 2000);
      }
    });
  });

  // Attach Read Aloud handlers
  list.querySelectorAll('.btn-read-aloud').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const text = decodeURIComponent(e.target.dataset.text);
      // If already speaking this text, stop it
      if (speechSynthesis.speaking) {
        stopReadAloud();
        e.target.textContent = ' Read';
        return;
      }
      e.target.textContent = ' Stop';
      readAloud(text);
      // Reset button label when done
      const resetLabel = () => { e.target.textContent = ' Read'; };
      setTimeout(resetLabel, text.split(' ').length * 450 + 1000); // estimate duration
    });
  });

  // Attach "I Used This" handlers
  list.querySelectorAll('.btn-use').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const tactic = e.target.dataset.tactic;
      const text = decodeURIComponent(e.target.dataset.text);
      state.tacticsUsed.push(tactic);
      state.conversationHistory.push({ role: 'customer', message: text, timestamp: Date.now(), phase: state.currentPhase, tactic });
      e.target.textContent = ' Recorded';
      e.target.disabled = true;
      saveState();
    });
  });

  $('responsesSection').style.display = 'block';
}

function showAnalysis(analysis) {
  const container = $('analysisBadges');
  clearElement(container);

  analysis.keywords.forEach(kw => {
    const badge = document.createElement('span');
    badge.className = `analysis-badge ${analysis.isPositive ? 'positive' : analysis.isObjection ? 'negative' : 'neutral'}`;
    badge.textContent = kw;
    container.appendChild(badge);
  });

  $('analysisResults').style.display = analysis.keywords.length > 0 ? 'block' : 'none';
}

function showDealEval(evaluation) {
  const container = $('dealScore');
  clearElement(container);

  const scoreCircle = document.createElement('div');
  scoreCircle.className = 'deal-score-circle';
  scoreCircle.style.borderColor = evaluation.color;
  scoreCircle.style.color = evaluation.color;
  scoreCircle.textContent = String(evaluation.score);

  const verdict = document.createElement('div');
  verdict.className = 'deal-verdict';
  verdict.style.color = evaluation.color;
  verdict.textContent = `${safeText(evaluation.icon)} ${safeText(evaluation.verdict)}`.trim();

  const action = document.createElement('div');
  action.className = 'deal-action';
  action.textContent = safeText(evaluation.action);

  const details = document.createElement('div');
  details.className = 'deal-details';
  (evaluation.details || []).forEach(detail => {
    const row = document.createElement('div');
    row.className = 'deal-detail-item';
    const icon = document.createElement('span');
    icon.textContent = safeText(detail.icon);
    const text = document.createElement('span');
    text.textContent = safeText(detail.text);
    row.append(icon, text);
    details.appendChild(row);
  });

  const savingsRow = document.createElement('div');
  savingsRow.className = 'deal-detail-item';
  const savingsIcon = document.createElement('span');
  savingsIcon.textContent = '';
  const savingsText = document.createElement('span');
  savingsText.textContent = `You'd save $${Number(evaluation.monthlySavings).toFixed(2)}/mo ($${Number(evaluation.annualSavings).toFixed(2)}/yr)`;
  savingsRow.append(savingsIcon, savingsText);
  details.appendChild(savingsRow);

  container.append(scoreCircle, verdict, action, details);
  $('offerEval').style.display = 'block';

  // Show accept deal banner when score is CONSIDER or ACCEPT
  if (evaluation.score >= 60) {
    const banner = $('acceptDealBanner');
    if (banner) banner.style.display = 'flex';
  }
}

// ===== DEAL ACCEPTANCE =====
function acceptDeal(evaluation) {
  if (!state.customerProfile) return;
  const cp = state.customerProfile;
  const bestOffer = state.offersReceived.length > 0
    ? Math.min(...state.offersReceived.map(o => o.amount))
    : null;

  if (!bestOffer) {
    alert('No offers recorded yet. Use " They offered $___" to log an offer first.');
    return;
  }

  const monthlySavings = cp.currentPremium - bestOffer;
  const annualSavings = monthlySavings * 12;

  // Record result in background
  chrome.runtime.sendMessage({
    type: 'SAVE_NEGOTIATION_RESULT',
    result: {
      company: cp.company || 'Unknown',
      acceptedRate: bestOffer,
      originalRate: cp.currentPremium,
      monthlySavings,
      annualSavings,
      phase: state.currentPhase,
      tacticsUsed: state.tacticsUsed.length
    }
  });

  // Update badge to show win
  chrome.runtime.sendMessage({ type: 'SESSION_ENDED' });
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    if (tabs[0]) {
      chrome.action.setBadgeText({ text: 'WIN', tabId: tabs[0].id });
      chrome.action.setBadgeBackgroundColor({ color: '#1A7A45', tabId: tabs[0].id });
    }
  });

  // Confetti flash
  const flash = document.createElement('div');
  flash.style.cssText = 'position:fixed;inset:0;background:rgba(26,122,69,0.15);z-index:9999;animation:flashIn 0.5s ease forwards;pointer-events:none;display:flex;align-items:center;justify-content:center;font-size:56px;';
  flash.textContent = '';
  document.body.appendChild(flash);
  setTimeout(() => flash.remove(), 1200);

  // Show success summary
  const banner = $('acceptDealBanner');
  if (banner) {
    clearElement(banner);
    const wrap = document.createElement('div');
    wrap.style.cssText = 'text-align:center;width:100%;padding:8px 0;';
    const icon = document.createElement('div');
    icon.style.cssText = 'font-size:28px;margin-bottom:6px;';
    const title = document.createElement('strong');
    title.style.cssText = 'font-size:15px;color:var(--accent-green);';
    title.textContent = `Deal Accepted! You saved $${annualSavings.toFixed(0)}/year`;
    const subtitle = document.createElement('p');
    subtitle.style.cssText = 'font-size:12px;color:var(--text-secondary);margin-top:4px;';
    subtitle.textContent = 'Check the Scoreboard to see your results.';
    wrap.append(icon, title, subtitle);
    banner.appendChild(wrap);
    banner.style.background = 'var(--accent-green-light)';
    banner.style.borderColor = 'var(--accent-green)';
  }

  // End session + update state
  state.isActive = false;
  state.lastSaved = { monthlySavings, annualSavings, company: cp.company };
  resetAnalysisPipeline();
  saveState();
  updateUI();

  // Switch to scoreboard
  setTimeout(() => {
    $$('.tab').forEach(t => t.classList.remove('active'));
    $$('.tab-content').forEach(p => p.classList.remove('active'));
    $('tabScoreboard').classList.add('active');
    $('scoreboardPanel').classList.add('active');
  }, 1800);
}

// ===== AI ERROR STATE =====
function showAiError() {
  const card = $('aiErrorCard');
  if (card) card.style.display = 'flex';
  // Update AI status badge
  setAiStatus($('aiStatus'), 'offline', 'AI offline — using built-in tactics');
  state.geminiActive = false;
}

function hideAiError() {
  const card = $('aiErrorCard');
  if (card) card.style.display = 'none';
}

function updateSharkTip(analysis = null) {
  const tips = PHASES[state.currentPhase]?.tips || [];
  let tip;

  if (analysis?.isDeflection) {
    tip = "They're deflecting! Don't let vague answers slide. Press for specifics about YOUR account.";
  } else if (analysis?.objectionType === 'already_best') {
    tip = '"Best rate" is almost never true. Retention teams and supervisors have access to deeper discounts.';
  } else {
    tip = tips[Math.floor(Math.random() * tips.length)] || 'Stay aggressive. Every dollar counts.';
  }

  $('sharkTip').querySelector('.shark-tip-text').textContent = tip;
}

function updateUI() {
  // Session status
  const statusDot = $('sessionStatus').querySelector('.status-dot');
  const statusText = $('sessionStatus').querySelector('.status-text');
  const isLive = Boolean(state.isActive || state.siteEnabled);
  statusDot.className = `status-dot ${isLive ? 'active' : 'inactive'}`;
  statusText.textContent = state.isActive ? 'Negotiating' : (state.siteEnabled ? 'Active' : 'Inactive');

  // Phase bar
  const phaseIndex = PHASE_ORDER.indexOf(state.currentPhase);
  $$('.phase-step').forEach((step, i) => {
    step.classList.remove('active', 'completed');
    if (i === phaseIndex) step.classList.add('active');
    else if (i < phaseIndex) step.classList.add('completed');
  });

  // Battle panel
  if (state.isActive) {
    $('battleInactive').style.display = 'none';
    $('battleActive').style.display = 'block';
  } else {
    $('battleInactive').style.display = 'block';
    $('battleActive').style.display = 'none';
  }

  // Scoreboard
  updateScoreboard();
}

function updateScoreboard() {
  if (!state.isActive || !state.customerProfile) return;

  const cp = state.customerProfile;
  $('scoreboardInactive').style.display = 'none';
  $('scoreboardActive').style.display = 'block';

  $('statOriginal').textContent = `$${cp.currentPremium}`;
  $('statTarget').textContent = `$${cp.targetRate}`;
  $('statOffers').textContent = `#${state.offersReceived.length}`;

  if (state.offersReceived.length > 0) {
    const bestOffer = Math.min(...state.offersReceived.map(o => o.amount));
    const savings = cp.currentPremium - bestOffer;
    $('statBestOffer').textContent = `$${bestOffer}`;
    $('savingsHero').querySelector('.savings-amount').textContent = `$${savings.toFixed(0)}`;
    $('savingsHero').querySelector('.savings-annual').textContent = `$${(savings * 12).toFixed(0)}/year`;

    // Offer history
    const offerList = $('offerList');
    clearElement(offerList);
    state.offersReceived.forEach((offer, i) => {
      const savings = cp.currentPremium - offer.amount;
      const pct = (savings / cp.currentPremium * 100).toFixed(1);
      const item = document.createElement('div');
      item.className = 'offer-item';

      const left = document.createElement('div');
      const rate = document.createElement('div');
      rate.className = 'offer-item-rate';
      rate.style.color = savings > 0 ? '#00E676' : '#FF1744';
      rate.textContent = `$${offer.amount}/mo`;
      const meta = document.createElement('div');
      meta.className = 'offer-item-meta';
      meta.textContent = `${safeText(offer.phase)} phase · Offer #${i + 1}`;
      left.append(rate, meta);

      const score = document.createElement('div');
      score.className = 'offer-item-score';
      score.style.color = savings > 0 ? '#00E676' : '#FF1744';
      score.textContent = `${savings > 0 ? '↓' : '↑'} ${Math.abs(Number(pct))}%`;

      item.append(left, score);
      offerList.appendChild(item);
    });
  }
}

function advancePhase() {
  const currentIndex = PHASE_ORDER.indexOf(state.currentPhase);
  if (currentIndex < PHASE_ORDER.length - 1) {
    state.currentPhase = PHASE_ORDER[currentIndex + 1];
    updateUI();
    updateSharkTip();
    saveState();

    // Generate new phase-appropriate responses
    const vars = getTemplateVars();
    const tactics = getTacticsForPhase(state.currentPhase).filter(t => !state.tacticsUsed.includes(t.id));
    const responses = tactics.slice(0, 3).map(tactic => {
      const template = tactic.templates.opening[Math.floor(Math.random() * tactic.templates.opening.length)];
      return { text: fillTemplate(template, vars), intensity: tactic.intensity, tactic: tactic.id, label: `${tactic.icon} ${tactic.name}` };
    });
    if (responses.length > 0) renderResponses(responses);
  }

  $('advancePhase').style.animation = '';
}

// ===== MODALS =====
function initModals() {
  $('closeDiscounts').addEventListener('click', () => $('discountsModal').style.display = 'none');
  $('closeRegulations').addEventListener('click', () => $('regulationsModal').style.display = 'none');
}

function showDiscounts() {
  const type = state.customerProfile?.insuranceType || 'auto';
  const discounts = INSURANCE_DISCOUNTS[type] || INSURANCE_DISCOUNTS.auto;
  const list = $('discountsList');
  clearElement(list);
  discounts.forEach(discount => {
    const item = document.createElement('div');
    item.className = 'discount-item';

    const left = document.createElement('div');
    const name = document.createElement('div');
    name.className = 'discount-name';
    name.textContent = safeText(discount.name);
    const desc = document.createElement('div');
    desc.className = 'discount-desc';
    desc.textContent = safeText(discount.description);
    left.append(name, desc);

    const savings = document.createElement('div');
    savings.className = 'discount-savings';
    savings.textContent = safeText(discount.avgSavings);

    item.append(left, savings);
    list.appendChild(item);
  });
  $('discountsModal').style.display = 'flex';
}

function showRegulations() {
  const stateName = state.customerProfile?.state || 'Default';
  const reg = STATE_REGULATIONS[stateName] || STATE_REGULATIONS.Default;
  const info = $('regulationsInfo');
  clearElement(info);

  const entries = [
    ['Rate Increases', reg.rateIncrease],
    ['Your Right to Explanation', reg.rightToExplanation],
    ['Regulatory Department', reg.department],
    ['Leverage Tips', reg.specialNotes]
  ];

  entries.forEach(([labelText, valueText]) => {
    const row = document.createElement('div');
    row.className = 'reg-item';
    const label = document.createElement('div');
    label.className = 'reg-label';
    label.textContent = labelText;
    const value = document.createElement('div');
    value.className = 'reg-value';
    value.textContent = safeText(valueText);
    row.append(label, value);
    info.appendChild(row);
  });

  const complaintRow = document.createElement('div');
  complaintRow.className = 'reg-item';
  const complaintLabel = document.createElement('div');
  complaintLabel.className = 'reg-label';
  complaintLabel.textContent = 'File a Complaint';
  const complaintValue = document.createElement('div');
  complaintValue.className = 'reg-value';
  const complaintLink = document.createElement('a');
  complaintLink.href = safeText(reg.complaintUrl);
  complaintLink.target = '_blank';
  complaintLink.rel = 'noopener noreferrer';
  complaintLink.style.color = 'var(--accent-cyan)';
  complaintLink.textContent = safeText(reg.complaintUrl);
  complaintValue.appendChild(complaintLink);
  complaintRow.append(complaintLabel, complaintValue);
  info.appendChild(complaintRow);

  $('regulationsModal').style.display = 'flex';
}

// ===== TEMPLATE VARIABLES =====
function getTemplateVars() {
  const cp = state.customerProfile || {};
  return {
    currentPremium: cp.currentPremium || '???',
    targetRate: cp.targetRate || Math.round((cp.currentPremium || 0) * 0.75),
    competitorRate: cp.competitorRate || Math.round((cp.currentPremium || 0) * 0.8),
    competitor: cp.competitor || 'a competing carrier',
    years: cp.yearsAsCustomer || '5+',
    claims: cp.claimsCount || 'zero',
    increase: cp.increaseAmount || '???',
    savings: Math.round((cp.currentPremium || 0) - (cp.competitorRate || (cp.currentPremium || 0) * 0.8)),
    company: cp.company || 'your company',
    state: cp.state || 'my state',
    currentDeductible: cp.currentDeductible || '500',
    newDeductible: cp.newDeductible || '1000',
    cleanYears: cp.cleanYears || cp.yearsAsCustomer || '5+',
    occupation: cp.occupation || 'my field'
  };
}

// ===== PERSISTENCE =====
function saveState() {
  try {
    if (state.privacy?.ephemeral) {
      if (typeof chrome !== 'undefined' && chrome.storage) {
        chrome.storage.local.remove('sharkState');
      } else {
        localStorage.removeItem('sharkState');
      }
      return;
    }

    const persistedState = {
      ...state,
      conversationHistory: (state.conversationHistory || []).slice(-100),
      offersReceived: (state.offersReceived || []).slice(-50),
      tacticsUsed: (state.tacticsUsed || []).slice(-50)
    };

    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ sharkState: persistedState });
    } else {
      localStorage.setItem('sharkState', JSON.stringify(persistedState));
    }
  } catch (e) { /* silent */ }
}

function loadState() {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.get('sharkState', (data) => {
        if (data.sharkState) {
          state = { ...state, ...data.sharkState };
          if (!state.privacy) state.privacy = { ephemeral: false };
          if (state.isActive) updateUI();
        }
        const privacyCheckbox = $('privacyEphemeral');
        if (privacyCheckbox) privacyCheckbox.checked = Boolean(state.privacy?.ephemeral);
      });
    } else {
      const saved = localStorage.getItem('sharkState');
      if (saved) {
        state = { ...state, ...JSON.parse(saved) };
        if (!state.privacy) state.privacy = { ephemeral: false };
        if (state.isActive) updateUI();
      }
      const privacyCheckbox = $('privacyEphemeral');
      if (privacyCheckbox) privacyCheckbox.checked = Boolean(state.privacy?.ephemeral);
    }
  } catch (e) { /* silent */ }
}

// ===== STORAGE-BASED MESSAGE RELAY =====
// FIX: Side panels can't receive runtime.onMessage reliably.
// Use chrome.storage.onChanged as the message bus (background writes, sidepanel reads).
function initStorageListener() {
  if (typeof chrome === 'undefined' || !chrome.storage) return;
  const relay = globalThis.InsureSharkRelayBus;

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;

    // Agent message auto-relayed from content script → background → storage
    const agentMessage = relay?.readChange
      ? relay.readChange(changes, 'agentMessage', 90000)
      : changes.agentMessage?.newValue || null;
    if (agentMessage) {
      const { text, timing } = agentMessage;
      if (text && state.isActive) {
        $('agentMessageInput').value = text;
        processAgentMessage({
          message: text,
          source: 'chat_auto',
          timing: {
            ...timing,
            _ts: agentMessage._ts,
            sidepanelReceivedAt: Date.now()
          }
        });
        // Flash the input to show auto-detection
        $('agentMessageInput').classList.add('auto-detected');
        setTimeout(() => $('agentMessageInput').classList.remove('auto-detected'), 2000);
      }
      if (chrome.storage?.local) chrome.storage.local.remove('agentMessage');
    }

    // Chat detected on a tab
    const chatDetected = relay?.readChange
      ? relay.readChange(changes, 'chatDetected', 90000)
      : changes.chatDetected?.newValue || null;
    if (chatDetected) {
      const { url } = chatDetected;
      const banner = $('chatDetectedBanner');
      if (banner) {
        banner.style.display = 'flex';
        let host = 'insurance site';
        if (url) {
          try { host = new URL(url).hostname; } catch (_) { host = 'insurance site'; }
        }
        banner.querySelector('.chat-detected-url').textContent = host;
      }
      if (chrome.storage?.local) chrome.storage.local.remove('chatDetected');
    }
  });
}

// ===== SAVINGS HISTORY =====
function loadSavingsHistory() {
  if (typeof chrome === 'undefined' || !chrome.storage) return;
  chrome.storage.local.get(['savingsHistory', 'totalSaved'], (data) => {
    const history = data.savingsHistory || [];
    if (history.length === 0) {
      const section = $('savingsHistorySection');
      if (section) section.style.display = 'none';
      return;
    }
    renderSavingsHistory(history);
  });
}

function renderSavingsHistory(history) {
  const section = $('savingsHistorySection');
  if (!section) return;
  section.style.display = 'block';

  const totalSavedMonthly = history.reduce((sum, h) => sum + (h.savings || 0), 0);
  const totalSavedAnnual = totalSavedMonthly * 12;

  const list = $('savingsHistoryList');
  clearElement(list);
  history.slice(0, 8).forEach(entry => {
    const item = document.createElement('div');
    item.className = 'history-item';

    const left = document.createElement('div');
    left.className = 'history-item-left';
    const company = document.createElement('div');
    company.className = 'history-item-company';
    company.textContent = `${safeText(entry.company, 'Unknown')} · ${safeText(entry.insuranceType, 'auto')}`;
    const date = document.createElement('div');
    date.className = 'history-item-date';
    date.textContent = safeText(entry.date);
    left.append(company, date);

    const right = document.createElement('div');
    right.className = 'history-item-right';
    const savings = document.createElement('div');
    savings.className = 'history-savings';
    savings.textContent = `$${(entry.savings || 0).toFixed(0)}/mo`;
    const annual = document.createElement('div');
    annual.className = 'history-annual';
    annual.textContent = `$${((entry.savings || 0) * 12).toFixed(0)}/yr saved`;
    right.append(savings, annual);

    item.append(left, right);
    list.appendChild(item);
  });

  if ($('totalSharkSavings')) {
    $('totalSharkSavings').textContent = `$${totalSavedAnnual.toFixed(0)}`;
  }
}

function recordSessionResult() {
  if (!state.customerProfile || state.offersReceived.length === 0) return;

  const cp = state.customerProfile;
  const bestOffer = Math.min(...state.offersReceived.map(o => o.amount));
  const savings = cp.currentPremium - bestOffer;
  if (savings <= 0) return;

  const result = {
    company: cp.company,
    insuranceType: cp.insuranceType,
    originalPremium: cp.currentPremium,
    bestOffer,
    savings,
    tacticsUsed: state.tacticsUsed.length,
    duration: state.startTime ? Math.round((Date.now() - state.startTime) / 60000) : 0,
    date: new Date().toLocaleDateString(),
    timestamp: Date.now()
  };

  chrome.runtime.sendMessage({ type: 'SAVE_NEGOTIATION_RESULT', result });

  // Request AI summary
  if (state.geminiActive && gemini.isReady) {
    gemini.generateSummary(result).then(summary => {
      if (summary) showAISummary(summary, result);
    }).catch(() => {});
  }
}

function showAISummary(summary, result) {
  const modal = document.createElement('div');
  modal.className = 'ai-summary-modal';
  const gradeColor = { A: '#00E676', B: '#40C4FF', C: '#FFD93D', D: '#FF6B35', F: '#FF1744' }[summary.grade] || '#888';

  const inner = document.createElement('div');
  inner.className = 'ai-summary-inner';

  const header = document.createElement('div');
  header.className = 'ai-summary-header';
  const grade = document.createElement('div');
  grade.className = 'ai-summary-grade';
  grade.style.color = gradeColor;
  grade.textContent = safeText(summary.grade, 'N/A');
  const right = document.createElement('div');
  const title = document.createElement('div');
  title.className = 'ai-summary-title';
  title.textContent = 'Negotiation Complete';
  const sub = document.createElement('div');
  sub.className = 'ai-summary-sub';
  sub.textContent = `$${result.savings.toFixed(0)}/mo · $${(result.savings * 12).toFixed(0)}/yr saved`;
  right.append(title, sub);
  header.append(grade, right);

  const makeSection = (heading, text) => {
    const section = document.createElement('div');
    section.className = 'ai-summary-section';
    const strong = document.createElement('strong');
    strong.textContent = heading;
    const paragraph = document.createElement('p');
    paragraph.textContent = safeText(text);
    section.append(strong, paragraph);
    return section;
  };

  const close = document.createElement('button');
  close.className = 'ai-summary-close';
  close.textContent = 'Close';
  close.addEventListener('click', () => modal.remove());

  inner.append(
    header,
    makeSection(' What You Did Well', summary.didWell),
    makeSection(' Improve Next Time', summary.improve),
    makeSection(' Insider Tip', summary.tip),
    close
  );
  modal.appendChild(inner);
  document.body.appendChild(modal);
}

// ===== EMAIL PLAYBOOK =====
function emailPlaybook() {
  const cp = state.customerProfile;
  if (!cp) return;

  const subject = encodeURIComponent(`InsureShark Playbook — ${cp.company} Negotiation`);

  let body = ` INSURESHARK NEGOTIATION PLAYBOOK\n`;
  body += `=============================================\n`;
  body += `Company: ${cp.company} | Type: ${cp.insuranceType || 'auto'}\n`;
  body += `Current: $${cp.currentPremium}/mo | Target: $${cp.targetRate}/mo\n`;
  body += `Competitor: ${cp.competitor} @ $${cp.competitorRate}/mo\n`;
  body += `Leverage: ${cp.yearsAsCustomer}yr customer, ${cp.claimsCount} claims\n\n`;

  body += `OPENING SCRIPT (Firm):\n`;
  body += `Hi, I need to discuss my ${cp.insuranceType || 'auto'} premium. It's gone up to $${cp.currentPremium}/month. `;
  body += `I've been a customer for ${cp.yearsAsCustomer} years with ${cp.claimsCount} claims. `;
  body += `${cp.competitor} quoted me $${cp.competitorRate}/month for the same coverage. I want to stay, but I need you to be competitive.\n\n`;

  body += `OBJECTION COUNTERS:\n`;
  body += `"Best rate": No offense, but that's the oldest line in insurance. Retention departments have deeper discounts. Put me through.\n`;
  body += `"Market conditions": I want SPECIFIC factors on MY account. My record hasn't changed. Give me the actuarial reason or I'll escalate to your state regulator.\n\n`;

  body += `DISCOUNTS TO REQUEST:\n`;
  const discounts = INSURANCE_DISCOUNTS[cp.insuranceType || 'auto'] || INSURANCE_DISCOUNTS.auto;
  discounts.slice(0, 8).forEach(d => { body += `- ${d.name} (${d.avgSavings})\n`; });

  body += `\nPowered by InsureShark  — Cut your premium. Keep your coverage.`;

  const mailto = `mailto:?subject=${subject}&body=${encodeURIComponent(body)}`;
  const a = document.createElement('a');
  a.href = mailto;
  a.click();
}

// ===== COMPETITOR DEEPLINKS =====
const COMPETITOR_QUOTE_LINKS = {
  'GEICO': 'https://www.geico.com/information/aboutgeico/affiliates/quote/?utm_source=insureshark',
  'Progressive': 'https://www.progressive.com/auto/quote/',
  'State Farm': 'https://www.statefarm.com/insurance/auto/quote',
  'Allstate': 'https://www.allstate.com/tools/quick-quote/',
  'Liberty Mutual': 'https://www.libertymutual.com/auto-insurance',
  'Nationwide': 'https://www.nationwide.com/personal/insurance/auto/',
  'Farmers': 'https://www.farmers.com/auto/',
  'Travelers': 'https://www.travelers.com/auto-insurance',
  'Lemonade': 'https://www.lemonade.com/car',
  'Root': 'https://www.rootinsurance.com/',
  'Hippo': 'https://www.hippo.com/',
  'AAA': 'https://www.aaa.com/stop/auto-insurance-quote',
  'Mercury': 'https://www.getmercury.com/auto%20insurance/'
};

function showCompetitorLinks() {
  const modal = document.createElement('div');
  modal.className = 'competitor-modal';
  const cp = state.customerProfile;
  const currentCompany = cp?.company || '';

  const inner = document.createElement('div');
  inner.className = 'competitor-modal-inner';
  const header = document.createElement('div');
  header.className = 'competitor-modal-header';
  const title = document.createElement('h3');
  title.textContent = '🃏 Get Competitor Quotes';
  const close = document.createElement('button');
  close.textContent = '×';
  close.addEventListener('click', () => modal.remove());
  header.append(title, close);

  const sub = document.createElement('p');
  sub.className = 'competitor-modal-sub';
  sub.textContent = 'Open these in new tabs to get real quotes — use them as leverage in your negotiation.';

  const links = document.createElement('div');
  links.className = 'competitor-links';
  Object.entries(COMPETITOR_QUOTE_LINKS)
    .filter(([name]) => name !== currentCompany)
    .forEach(([name, url]) => {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'competitor-link-item';

      const nameEl = document.createElement('span');
      nameEl.className = 'competitor-link-name';
      nameEl.textContent = name;

      const arrow = document.createElement('span');
      arrow.className = 'competitor-link-arrow';
      arrow.textContent = '→ Get Quote';

      link.append(nameEl, arrow);
      links.appendChild(link);
    });

  inner.append(header, sub, links);
  modal.appendChild(inner);
  document.body.appendChild(modal);
}

// ===== RENEWAL ALERT SETUP =====
function setupRenewalAlert(renewalDateStr) {
  if (!renewalDateStr || typeof chrome === 'undefined') return;
  const renewal = new Date(renewalDateStr);
  const now = new Date();
  const daysUntil = Math.round((renewal - now) / (1000 * 60 * 60 * 24));
  if (daysUntil > 0) {
    const company = state.customerProfile?.company || 'your insurer';
    chrome.runtime.sendMessage({
      type: 'SET_RENEWAL_ALARM',
      company,
      daysUntilRenewal: daysUntil
    });
  }
}

// ===== INIT EXTRA FEATURES ON DOM READY =====
document.addEventListener('DOMContentLoaded', () => {
  initStorageListener();
  loadSavingsHistory();

  // Wire email playbook button if present
  const emailBtn = $('emailPlaybook');
  if (emailBtn) emailBtn.addEventListener('click', emailPlaybook);

  // Wire competitor links button if present
  const compBtn = $('getCompetitorQuotes');
  if (compBtn) compBtn.addEventListener('click', showCompetitorLinks);

  // Wire end session button
  const endBtn = $('endSession');
  if (endBtn) {
    endBtn.addEventListener('click', () => {
      if (!state.isActive) return;
      if (confirm('End negotiation session and save results?')) {
        recordSessionResult();
        state.isActive = false;
        state.currentPhase = 'OPENING';
        resetAnalysisPipeline();
        updateUI();
        saveState();
        if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
          chrome.runtime.sendMessage({ type: 'SESSION_ENDED' });
        }
        loadSavingsHistory();
      }
    });
  }
});
