/**
 * InsureShark 🦈 — Negotiation State Machine
 * Manages the 5-phase negotiation flow
 */

import { getTacticsForPhase, fillTemplate } from './tactics.js';
import { evaluateDeal } from './deal-evaluator.js';
import { checkCoverage } from './coverage-guard.js';

const PHASES = {
  OPENING: {
    name: 'Opening',
    icon: '🎯',
    color: '#4ECDC4',
    description: 'State your case clearly and establish authority',
    tips: [
      'Be polite but firm — set the tone early',
      'Mention your tenure and clean record immediately',
      'State that you\'re exploring other options',
      'Ask them to explain the rate increase in detail'
    ],
    nextPhase: 'INFORMATION'
  },
  INFORMATION: {
    name: 'Information Gathering',
    icon: '🔍',
    color: '#FFD93D',
    description: 'Get the agent to justify the rate increase',
    tips: [
      'Ask pointed questions about what changed',
      'Request specific factors affecting YOUR rate',
      'Don\'t accept vague "market conditions" answers',
      'Document every reason they give — use it against them later'
    ],
    nextPhase: 'PRESSURE'
  },
  PRESSURE: {
    name: 'Pressure',
    icon: '🔥',
    color: '#FF6B35',
    description: 'Deploy competitor quotes and demand action',
    tips: [
      'Now is the time to use competitor quotes',
      'Stack multiple tactics — loyalty + competitor + cancellation',
      'Don\'t accept the first discount offered',
      'Push for at least 15-25% reduction'
    ],
    nextPhase: 'ESCALATION'
  },
  ESCALATION: {
    name: 'Escalation',
    icon: '⚡',
    color: '#FF1744',
    description: 'Request supervisor or retention department',
    tips: [
      'If the frontline agent can\'t help, escalate immediately',
      'Retention departments have deeper discounts',
      'Supervisors can override standard pricing',
      'Mentioning regulatory complaints creates urgency'
    ],
    nextPhase: 'CLOSE'
  },
  CLOSE: {
    name: 'Close the Deal',
    icon: '🦈',
    color: '#00E676',
    description: 'Lock in the best rate with confirmed coverage',
    tips: [
      'Get the rate in writing before hanging up',
      'Verify ALL coverage remains the same',
      'Get a confirmation number',
      'Ask when the new rate takes effect',
      'Set a reminder to review before next renewal'
    ],
    nextPhase: null
  }
};

class NegotiationEngine {
  constructor() {
    this.currentPhase = 'OPENING';
    this.conversationHistory = [];
    this.offersReceived = [];
    this.tacticsUsed = [];
    this.customerProfile = null;
    this.startTime = null;
    this.isActive = false;
  }

  /**
   * Start a new negotiation session
   */
  startSession(customerProfile) {
    this.customerProfile = customerProfile;
    this.currentPhase = 'OPENING';
    this.conversationHistory = [];
    this.offersReceived = [];
    this.tacticsUsed = [];
    this.startTime = Date.now();
    this.isActive = true;

    return {
      phase: this.getPhaseInfo(),
      suggestedTactics: this.getSuggestedTactics(),
      openingMoves: this.getOpeningMoves()
    };
  }

  /**
   * Process a message from the insurance agent
   */
  processAgentMessage(message) {
    this.conversationHistory.push({
      role: 'agent',
      message: message,
      timestamp: Date.now(),
      phase: this.currentPhase
    });

    // Analyze the message to detect offers, objections, or phase triggers
    const analysis = this.analyzeAgentMessage(message);
    
    // If an offer was detected, evaluate it
    if (analysis.containsOffer) {
      this.offersReceived.push({
        amount: analysis.offerAmount,
        message: message,
        timestamp: Date.now(),
        phase: this.currentPhase
      });
    }

    // Check if we should advance the phase
    if (analysis.shouldAdvancePhase) {
      this.advancePhase();
    }

    return {
      analysis: analysis,
      suggestedResponses: this.generateResponses(analysis),
      phase: this.getPhaseInfo(),
      dealScore: analysis.containsOffer ? this.scoreDeal(analysis.offerAmount) : null,
      sharkTip: this.getSharkTip(analysis)
    };
  }

  /**
   * Record that the customer sent a message
   */
  recordCustomerMessage(message, tacticUsed = null) {
    this.conversationHistory.push({
      role: 'customer',
      message: message,
      timestamp: Date.now(),
      phase: this.currentPhase,
      tactic: tacticUsed
    });

    if (tacticUsed) {
      this.tacticsUsed.push(tacticUsed);
    }
  }

  /**
   * Analyze an agent's message for key signals
   */
  analyzeAgentMessage(message) {
    const lowerMsg = message.toLowerCase();
    const analysis = {
      containsOffer: false,
      offerAmount: null,
      isObjection: false,
      objectionType: null,
      isPositive: false,
      isDeflection: false,
      shouldAdvancePhase: false,
      keywords: []
    };

    // Detect dollar amounts (potential offers)
    const dollarMatch = message.match(/\$\s*(\d+(?:,\d{3})*(?:\.\d{2})?)/g);
    if (dollarMatch) {
      analysis.containsOffer = true;
      analysis.offerAmount = parseFloat(dollarMatch[0].replace(/[$,]/g, ''));
    }

    // Detect percentage discounts
    const percentMatch = message.match(/(\d+(?:\.\d+)?)\s*%/);
    if (percentMatch) {
      analysis.keywords.push(`${percentMatch[1]}% mentioned`);
    }

    // Detect objection patterns
    const objectionPatterns = {
      'cant_do': /(?:can'?t|cannot|unable|not able|not possible|unfortunately)/i,
      'policy_limit': /(?:policy|guideline|regulation|system|limit)/i,
      'already_best': /(?:already|best|lowest|can'?t go lower|rock bottom)/i,
      'coverage_warning': /(?:coverage|protection|risk|expose|vulnerable)/i,
      'deflection': /(?:understand|appreciate|let me check|one moment|hold on)/i
    };

    for (const [type, pattern] of Object.entries(objectionPatterns)) {
      if (pattern.test(message)) {
        analysis.isObjection = true;
        analysis.objectionType = type;
        analysis.keywords.push(type.replace('_', ' '));
      }
    }

    // Detect positive signals
    const positivePatterns = /(?:i can offer|we can do|discount|reduce|lower|savings?|special|exception)/i;
    if (positivePatterns.test(message)) {
      analysis.isPositive = true;
      analysis.keywords.push('positive signal');
    }

    // Detect deflection
    const deflectionPatterns = /(?:market conditions|industry-wide|everyone|across the board|standard|normal)/i;
    if (deflectionPatterns.test(message)) {
      analysis.isDeflection = true;
      analysis.keywords.push('deflection');
    }

    // Detect transfer/escalation signals
    const transferPatterns = /(?:transfer|supervisor|manager|specialist|retention|department)/i;
    if (transferPatterns.test(message)) {
      analysis.keywords.push('escalation opportunity');
    }

    // Phase advancement logic
    if (this.currentPhase === 'OPENING' && this.conversationHistory.filter(m => m.role === 'agent').length >= 2) {
      analysis.shouldAdvancePhase = true;
    }
    if (this.currentPhase === 'INFORMATION' && (analysis.isDeflection || this.conversationHistory.filter(m => m.phase === 'INFORMATION' && m.role === 'agent').length >= 3)) {
      analysis.shouldAdvancePhase = true;
    }

    return analysis;
  }

  /**
   * Generate response suggestions based on agent message analysis
   */
  generateResponses(analysis) {
    const responses = [];
    const availableTactics = getTacticsForPhase(this.currentPhase)
      .filter(t => !this.tacticsUsed.includes(t.id));
    const vars = this.getTemplateVariables();

    // If they made an offer, evaluate it first
    if (analysis.containsOffer) {
      const dealScore = this.scoreDeal(analysis.offerAmount);
      if (dealScore.verdict === 'REJECT') {
        // Push back responses
        responses.push({
          text: `That's a step in the right direction, but I was hoping for something closer to $${vars.targetRate}/month. I'm seeing rates ${Math.round((analysis.offerAmount - vars.targetRate) / vars.targetRate * 100)}% lower from competitors. Can you do better?`,
          intensity: 7,
          tactic: 'counter_offer',
          label: '🔥 Push for More'
        });
      } else if (dealScore.verdict === 'CONSIDER') {
        responses.push({
          text: `We're getting closer. That's a decent offer, but I'd like to see if we can close the remaining gap. Can you check if there are any additional discounts we haven't applied yet?`,
          intensity: 5,
          tactic: 'squeeze',
          label: '🤏 Squeeze More'
        });
      } else if (dealScore.verdict === 'ACCEPT') {
        responses.push({
          text: `That works for me. Before I confirm, I want to verify: all my current coverage limits and deductibles remain exactly the same, correct? And can I get a confirmation number and written summary of the new rate?`,
          intensity: 2,
          tactic: 'accept',
          label: '✅ Accept & Lock In'
        });
      }
    }

    // If they're objecting, counter it
    if (analysis.isObjection && analysis.objectionType) {
      const counterTactic = this.getCounterForObjection(analysis.objectionType);
      if (counterTactic) {
        responses.push(counterTactic);
      }
    }

    // Add phase-appropriate tactics
    for (const tactic of availableTactics.slice(0, 2)) {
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

    // Sort by intensity (mid-high first for aggressive negotiation)
    responses.sort((a, b) => b.intensity - a.intensity);

    return responses.slice(0, 3);
  }

  /**
   * Get counter-response for specific objection types
   */
  getCounterForObjection(objectionType) {
    const vars = this.getTemplateVariables();
    const counters = {
      'cant_do': {
        text: `I understand there are limits at your level. Could you please transfer me to someone with more authority? A retention specialist or supervisor might have access to different options.`,
        intensity: 8,
        tactic: 'escalation_request',
        label: '⬆️ Escalate'
      },
      'already_best': {
        text: `With all respect, I find that hard to accept. I have a competing quote for $${vars.competitorRate}/month with equivalent coverage. If this truly is your best, then I'll need to proceed with that other offer.`,
        intensity: 9,
        tactic: 'competitor_pressure',
        label: '💀 Call Their Bluff'
      },
      'policy_limit': {
        text: `I appreciate that there are policies in place. But policies also exist to retain valuable long-term customers. I've been with you for ${vars.years} years. Surely there's an exception process for customers in my position?`,
        intensity: 7,
        tactic: 'exception_request',
        label: '🎯 Push Exception'
      },
      'coverage_warning': {
        text: `I'm not asking to reduce my coverage — I'm asking for a fair price on the coverage I already have. My risk profile hasn't changed, so my rate shouldn't be going up.`,
        intensity: 6,
        tactic: 'redirect',
        label: '🔄 Redirect'
      },
      'deflection': {
        text: `I understand market conditions exist, but I need specifics about MY account. What factors on MY profile are driving this increase? I have a right to know.`,
        intensity: 7,
        tactic: 'demand_specifics',
        label: '🔍 Demand Specifics'
      }
    };

    return counters[objectionType] || null;
  }

  /**
   * Get template variables from customer profile
   */
  getTemplateVariables() {
    if (!this.customerProfile) return {};
    const cp = this.customerProfile;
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
      cancelDate: cp.cancelDate || 'end of this billing cycle',
      currentDeductible: cp.currentDeductible || '500',
      newDeductible: cp.newDeductible || '1000',
      cleanYears: cp.cleanYears || cp.yearsAsCustomer || '5+',
      occupation: cp.occupation || 'my field',
      otherPolicies: cp.otherPolicies || 'home and auto',
      gap: Math.abs(Math.round((cp.currentPremium || 0) - (cp.competitorRate || (cp.currentPremium || 0) * 0.8))),
      newRate: '___',
      effectiveDate: 'immediately'
    };
  }

  /**
   * Score a deal offer
   */
  scoreDeal(offerAmount) {
    const cp = this.customerProfile;
    if (!cp || !cp.currentPremium) {
      return { score: 50, verdict: 'CONSIDER', reason: 'Cannot evaluate without current premium data' };
    }

    const savingsPercent = ((cp.currentPremium - offerAmount) / cp.currentPremium) * 100;
    const targetMet = cp.targetRate ? offerAmount <= cp.targetRate : savingsPercent >= 15;

    let score, verdict, reason;

    if (savingsPercent >= 25 || (targetMet && savingsPercent >= 15)) {
      score = 90;
      verdict = 'ACCEPT';
      reason = `🟢 Excellent deal! ${savingsPercent.toFixed(1)}% savings ($${(cp.currentPremium - offerAmount).toFixed(2)}/mo). This is a strong result.`;
    } else if (savingsPercent >= 15 || targetMet) {
      score = 70;
      verdict = 'CONSIDER';
      reason = `🟡 Good offer — ${savingsPercent.toFixed(1)}% savings. You could push for more, but this is respectable.`;
    } else if (savingsPercent >= 5) {
      score = 40;
      verdict = 'REJECT';
      reason = `🔴 Only ${savingsPercent.toFixed(1)}% savings. Push harder — you should aim for at least 15-25% reduction.`;
    } else {
      score = 10;
      verdict = 'REJECT';
      reason = `🔴 Insulting offer. ${savingsPercent.toFixed(1)}% is barely a token gesture. Escalate immediately.`;
    }

    return { score, verdict, reason, savingsPercent, monthlySavings: cp.currentPremium - offerAmount };
  }

  /**
   * Get contextual shark tips
   */
  getSharkTip(analysis) {
    const tips = {
      OPENING: [
        '🦈 Be warm but firm. You\'re setting the tone for the entire negotiation.',
        '🦈 Don\'t reveal your target price yet — let them make the first move.',
        '🦈 Mention competitors early to signal you have options.'
      ],
      INFORMATION: [
        '🦈 Don\'t let them hide behind "market conditions." Demand YOUR specific factors.',
        '🦈 Take notes on every reason they give — you\'ll use these as leverage later.',
        '🦈 If they can\'t explain the increase clearly, they probably can\'t defend it.'
      ],
      PRESSURE: [
        '🦈 Now is the time to go hard. Stack competitor quotes + loyalty pressure.',
        '🦈 Never accept the first counter-offer. There\'s always more room.',
        '🦈 If they\'re getting closer, say "We\'re almost there" to keep momentum.'
      ],
      ESCALATION: [
        '🦈 Retention departments exist specifically to give discounts. Use them.',
        '🦈 Supervisors can override what regular agents can\'t. Always escalate.',
        '🦈 Mentioning your state insurance commissioner creates real urgency.'
      ],
      CLOSE: [
        '🦈 ALWAYS get the new rate in writing before ending the chat.',
        '🦈 Verify every coverage detail hasn\'t changed.',
        '🦈 Get a confirmation number. No number = no deal.'
      ]
    };

    if (analysis && analysis.isDeflection) {
      return '🦈 They\'re deflecting! Don\'t let vague answers slide. Press for specifics.';
    }
    if (analysis && analysis.isObjection && analysis.objectionType === 'already_best') {
      return '🦈 "Best rate" is almost never true. Retention and supervisors have deeper discounts.';
    }

    const phaseTips = tips[this.currentPhase] || tips.OPENING;
    return phaseTips[Math.floor(Math.random() * phaseTips.length)];
  }

  /**
   * Advance to the next phase
   */
  advancePhase() {
    const currentPhaseConfig = PHASES[this.currentPhase];
    if (currentPhaseConfig && currentPhaseConfig.nextPhase) {
      this.currentPhase = currentPhaseConfig.nextPhase;
    }
  }

  /**
   * Manually set the phase
   */
  setPhase(phase) {
    if (PHASES[phase]) {
      this.currentPhase = phase;
    }
  }

  /**
   * Get current phase info
   */
  getPhaseInfo() {
    return {
      id: this.currentPhase,
      ...PHASES[this.currentPhase],
      availableTactics: getTacticsForPhase(this.currentPhase).length,
      progress: Object.keys(PHASES).indexOf(this.currentPhase) / (Object.keys(PHASES).length - 1) * 100
    };
  }

  /**
   * Get opening moves for a new session
   */
  getOpeningMoves() {
    const vars = this.getTemplateVariables();
    return [
      {
        text: fillTemplate(
          `Hi, I'm calling about my policy renewal. I've been a customer for {years} years with {claims} claims, and I was surprised to see my premium increased to $\{currentPremium}/month. I'd like to discuss getting a rate that better reflects my loyalty and clean record.`,
          vars
        ),
        intensity: 5,
        tactic: 'loyalty_play',
        label: '🤝 Open with Loyalty'
      },
      {
        text: fillTemplate(
          `Hi, I need to discuss my premium. It's gone up to $\{currentPremium}/month and I've been comparing rates. I have a quote from {competitor} for $\{competitorRate}/month with similar coverage. I'd rather stay with you, but I need you to be competitive.`,
          vars
        ),
        intensity: 7,
        tactic: 'competitor_card',
        label: '🃏 Open with Competitors'
      },
      {
        text: fillTemplate(
          `Hi, I'm considering canceling my policy. My rate went up to $\{currentPremium}/month despite having a clean record for {years} years. Before I switch to another provider, I wanted to give you a chance to retain my business.`,
          vars
        ),
        intensity: 9,
        tactic: 'cancellation_bluff',
        label: '💀 Open Aggressively'
      }
    ];
  }

  /**
   * Get session summary
   */
  getSummary() {
    return {
      duration: this.startTime ? Math.round((Date.now() - this.startTime) / 60000) : 0,
      messagesExchanged: this.conversationHistory.length,
      offersReceived: this.offersReceived.length,
      tacticsUsed: this.tacticsUsed.length,
      currentPhase: this.currentPhase,
      bestOffer: this.offersReceived.length > 0 
        ? Math.min(...this.offersReceived.map(o => o.amount))
        : null,
      originalPremium: this.customerProfile?.currentPremium,
      savings: this.offersReceived.length > 0 && this.customerProfile?.currentPremium
        ? this.customerProfile.currentPremium - Math.min(...this.offersReceived.map(o => o.amount))
        : 0
    };
  }

  /**
   * Get suggested tactics that haven't been used yet
   */
  getSuggestedTactics() {
    return getTacticsForPhase(this.currentPhase)
      .filter(t => !this.tacticsUsed.includes(t.id))
      .sort((a, b) => b.intensity - a.intensity);
  }

  /**
   * Export session data for storage
   */
  exportSession() {
    return {
      customerProfile: this.customerProfile,
      currentPhase: this.currentPhase,
      conversationHistory: this.conversationHistory,
      offersReceived: this.offersReceived,
      tacticsUsed: this.tacticsUsed,
      startTime: this.startTime,
      isActive: this.isActive
    };
  }

  /**
   * Import a saved session
   */
  importSession(data) {
    this.customerProfile = data.customerProfile;
    this.currentPhase = data.currentPhase;
    this.conversationHistory = data.conversationHistory || [];
    this.offersReceived = data.offersReceived || [];
    this.tacticsUsed = data.tacticsUsed || [];
    this.startTime = data.startTime;
    this.isActive = data.isActive;
  }
}

export { NegotiationEngine, PHASES };
