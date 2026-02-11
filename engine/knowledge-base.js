/**
 * InsureShark 🦈 — Knowledge Base
 * Insurance data, regulations, discounts, competitor info
 */

const INSURANCE_DISCOUNTS = {
  auto: [
    { name: 'Safe Driver / Good Driver', avgSavings: '10-25%', description: 'Clean driving record, no accidents or violations for 3-5+ years' },
    { name: 'Multi-Car', avgSavings: '10-25%', description: 'Insuring multiple vehicles on the same policy' },
    { name: 'Multi-Policy / Bundle', avgSavings: '5-20%', description: 'Bundling auto with home, renters, or other policies' },
    { name: 'Good Student', avgSavings: '5-15%', description: 'Full-time student with B average or above' },
    { name: 'Defensive Driving Course', avgSavings: '5-15%', description: "Completing an approved defensive driving course" },
    { name: 'Low Mileage', avgSavings: '5-15%', description: 'Driving fewer than 7,500-10,000 miles per year' },
    { name: 'Anti-Theft Device', avgSavings: '5-15%', description: 'Having alarm system, GPS tracker, or VIN etching' },
    { name: 'Paid-in-Full / Annual Pay', avgSavings: '5-12%', description: 'Paying the full premium upfront instead of monthly' },
    { name: 'Automatic Payment', avgSavings: '3-8%', description: 'Enrolling in automatic payment/EFT' },
    { name: 'Paperless / E-Billing', avgSavings: '2-5%', description: 'Opting for electronic statements and billing' },
    { name: 'Loyalty / Tenure', avgSavings: '5-15%', description: 'Being a long-term customer (3-5+ years)' },
    { name: 'Military / Veteran', avgSavings: '5-15%', description: 'Active military, veteran, or military family' },
    { name: 'Professional / Affinity Group', avgSavings: '3-10%', description: 'Professional association, alumni, employer group discounts' },
    { name: 'Telematics / Usage-Based', avgSavings: '10-30%', description: 'Installing a tracking device or app to monitor driving habits' },
    { name: 'Vehicle Safety Features', avgSavings: '5-10%', description: 'Anti-lock brakes, airbags, backup camera, collision avoidance' },
    { name: 'Homeowner', avgSavings: '3-10%', description: 'Discount for customers who own their home (even without bundling)' },
    { name: 'Good Credit', avgSavings: '10-25%', description: 'Maintaining a good credit/insurance score (not available in all states)' },
    { name: 'Accident Forgiveness', avgSavings: 'Prevents increase', description: "First accident doesn't raise your rate (sometimes free with tenure)" },
    { name: 'New Car', avgSavings: '5-10%', description: 'Discount for vehicles less than 3 years old' },
    { name: 'Distant Student', avgSavings: '5-15%', description: 'Student away at school 100+ miles without a car' }
  ],
  home: [
    { name: 'Multi-Policy / Bundle', avgSavings: '5-20%', description: 'Bundling home with auto or other policies' },
    { name: 'Security System', avgSavings: '5-15%', description: 'Monitored alarm, smart home security' },
    { name: 'Smoke/Fire Alarm', avgSavings: '2-5%', description: 'Having working smoke and fire detection systems' },
    { name: 'Sprinkler System', avgSavings: '5-10%', description: 'Automatic fire sprinkler system' },
    { name: 'New Roof', avgSavings: '5-20%', description: 'Recently replaced roof (within 10 years)' },
    { name: 'Claims-Free', avgSavings: '5-20%', description: 'No claims for 3-5+ years' },
    { name: 'New Home', avgSavings: '5-15%', description: 'Home built within last 10 years' },
    { name: 'Impact-Resistant Roof', avgSavings: '5-35%', description: 'Class 4 impact-resistant roofing materials' },
    { name: 'Gated Community', avgSavings: '5-10%', description: 'Living in a gated or secured community' },
    { name: 'Paid-in-Full', avgSavings: '5-12%', description: 'Paying the full premium upfront' }
  ]
};

const STATE_REGULATIONS = {
  'California': {
    rateIncrease: 'Insurers must file rate changes with the CA Dept of Insurance. Consumers can request a public hearing on rate increases.',
    priceBased: 'Credit score cannot be used as a rating factor for auto insurance.',
    rightToExplanation: 'You have the right to a detailed written explanation of how your rate was calculated.',
    department: 'California Department of Insurance',
    complaintUrl: 'https://www.insurance.ca.gov/01-consumers/101-help/',
    specialNotes: 'Prop 103 requires prior approval of rates. You can challenge excessive rates.'
  },
  'Texas': {
    rateIncrease: 'Texas uses a file-and-use system. Rates must be filed with TDI but can be used before approval.',
    rightToExplanation: 'You can request an explanation of rating factors.',
    department: 'Texas Department of Insurance',
    complaintUrl: 'https://www.tdi.texas.gov/consumer/complaints/',
    specialNotes: 'Texas has a benchmark rate system. Ask if your insurer is above the benchmark.'
  },
  'Florida': {
    rateIncrease: 'Rates must be filed with the FL OIR. Rate increases over 15% may require a hearing.',
    rightToExplanation: 'You can request individual rating information.',
    department: 'Florida Office of Insurance Regulation',
    complaintUrl: 'https://www.myfloridacfo.com/division/consumers/needourhelp.htm',
    specialNotes: 'Florida has high premiums due to weather risk. Focus on wind mitigation credits.'
  },
  'New York': {
    rateIncrease: 'NY requires prior approval for all rate changes. Rates must be justified.',
    priceBased: 'Credit score use is heavily regulated.',
    rightToExplanation: 'Full transparency on rating factors is required by state law.',
    department: 'New York Department of Financial Services',
    complaintUrl: 'https://www.dfs.ny.gov/consumers/file-complaint',
    specialNotes: 'Strong consumer protection state. Threaten DFS complaint for leverage.'
  },
  'Default': {
    rateIncrease: 'Most states require insurers to file rate changes. You can request documentation on what factors affected your specific rate.',
    rightToExplanation: 'In most states, you have the right to understand why your rate changed.',
    department: 'Your State Department of Insurance',
    complaintUrl: 'https://www.naic.org/state_web_map.htm',
    specialNotes: 'Contact your state insurance department to understand your specific rights. Filing a complaint creates a paper trail.'
  }
};

const COMPETITOR_BENCHMARKS = {
  auto: {
    national_average: { monthly: 183, annual: 2197 },
    by_company: {
      'GEICO': { monthly: 155, rating: 'Low-Mid', strengths: 'Low rates, strong online tools', weaknesses: 'Limited agent network' },
      'Progressive': { monthly: 165, rating: 'Mid', strengths: 'Name Your Price tool, usage-based option', weaknesses: 'Higher for some demographics' },
      'State Farm': { monthly: 170, rating: 'Mid', strengths: 'Strong agent network, bundling', weaknesses: 'Higher base rates' },
      'Allstate': { monthly: 185, rating: 'Mid-High', strengths: 'Accident forgiveness, Drivewise', weaknesses: 'Premium pricing' },
      'USAA': { monthly: 120, rating: 'Lowest', strengths: 'Best rates, best service', weaknesses: 'Military only' },
      'Mercury': { monthly: 145, rating: 'Low', strengths: 'Low CA rates, good value', weaknesses: 'Limited states' },
      'Liberty Mutual': { monthly: 190, rating: 'High', strengths: 'New car replacement, accident forgiveness', weaknesses: 'Higher rates' },
      'Nationwide': { monthly: 175, rating: 'Mid', strengths: 'Vanishing deductible, SmartRide', weaknesses: 'Average pricing' },
      'Farmers': { monthly: 180, rating: 'Mid', strengths: 'Signal app savings, agent support', weaknesses: 'Higher premiums' },
      'Travelers': { monthly: 160, rating: 'Low-Mid', strengths: 'Competitive rates, IntelliDrive', weaknesses: 'Limited availability' }
    }
  }
};

const AGENT_OBJECTION_PATTERNS = {
  'market_conditions': {
    pattern: /(?:market|industry|across the board|everyone|general increase|standard)/i,
    meaning: 'Agent is blaming external factors instead of addressing your individual rate.',
    counter: 'Don\'t accept "market conditions" as a reason your individual rate went up. Your personal risk factors should matter more.'
  },
  'claims_in_area': {
    pattern: /(?:claims in your area|zip code|neighborhood|territory|local|region)/i,
    meaning: 'Agent is pointing to geographic risk factors you can\'t control.',
    counter: 'While area affects rates, your personal record should offset area risk. Push for individual merit-based pricing.'
  },
  'coverage_value': {
    pattern: /(?:value|protection|peace of mind|what you\'re getting|coverage is worth)/i,
    meaning: 'Agent is trying to shift focus from price to perceived value.',
    counter: 'Don\'t let them change the subject. You know the value of your coverage. The question is whether the price is fair.'
  },
  'system_limits': {
    pattern: /(?:system|computer|can\'t override|not in my power|not authorized|unable)/i,
    meaning: 'Agent may genuinely be limited. This is your cue to escalate.',
    counter: 'Every system has overrides. Ask for someone who has the authority.'
  },
  'best_rate': {
    pattern: /(?:best (?:rate|price|we can do)|lowest|can\'t go (?:lower|any further)|bottom)/i,
    meaning: 'Agent claims this is the floor. It almost never really is.',
    counter: 'The "best rate" from a frontline agent is almost never the company\'s actual best rate. Retention teams have different rate tables.'
  }
};

/**
 * Get discounts for a specific insurance type
 */
function getDiscountsForType(type = 'auto') {
  return INSURANCE_DISCOUNTS[type] || INSURANCE_DISCOUNTS.auto;
}

/**
 * Get state-specific regulations
 */
function getStateRegulations(state) {
  return STATE_REGULATIONS[state] || STATE_REGULATIONS.Default;
}

/**
 * Get competitor benchmarks
 */
function getCompetitorData(company) {
  const data = COMPETITOR_BENCHMARKS.auto.by_company;
  const result = { requestedCompany: data[company] || null, allCompanies: data, nationalAverage: COMPETITOR_BENCHMARKS.auto.national_average };
  
  // Find cheaper competitors
  if (company && data[company]) {
    result.cheaperCompetitors = Object.entries(data)
      .filter(([name, info]) => name !== company && info.monthly < data[company].monthly)
      .sort((a, b) => a[1].monthly - b[1].monthly);
  }
  
  return result;
}

/**
 * Identify which discounts a customer might be missing
 */
function findMissingDiscounts(customerProfile, appliedDiscounts = []) {
  const allDiscounts = getDiscountsForType(customerProfile.insuranceType || 'auto');
  const applied = new Set(appliedDiscounts.map(d => d.toLowerCase()));
  
  return allDiscounts.filter(d => !applied.has(d.name.toLowerCase()));
}

/**
 * Analyze an agent's objection and suggest counter
 */
function analyzeObjection(message) {
  for (const [key, pattern] of Object.entries(AGENT_OBJECTION_PATTERNS)) {
    if (pattern.pattern.test(message)) {
      return { type: key, ...pattern };
    }
  }
  return null;
}

export {
  INSURANCE_DISCOUNTS,
  STATE_REGULATIONS,
  COMPETITOR_BENCHMARKS,
  AGENT_OBJECTION_PATTERNS,
  getDiscountsForType,
  getStateRegulations,
  getCompetitorData,
  findMissingDiscounts,
  analyzeObjection
};
