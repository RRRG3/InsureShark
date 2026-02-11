/**
 * InsureShark 🦈 — Deal Evaluator
 * Scores offers and makes accept/reject recommendations
 */

class DealEvaluator {
  constructor(customerProfile = {}) {
    this.customerProfile = customerProfile;
    this.evaluationHistory = [];
  }

  setProfile(profile) {
    this.customerProfile = profile;
  }

  /**
   * Evaluate a deal offer
   * @param {number} offeredRate - The rate the agent is offering
   * @param {Object} offeredCoverage - Coverage details (optional)
   * @returns {Object} - Full evaluation with score, verdict, and reasoning
   */
  evaluate(offeredRate, offeredCoverage = null) {
    const cp = this.customerProfile;
    const currentPremium = cp.currentPremium || 0;
    const targetRate = cp.targetRate || currentPremium * 0.75;

    if (!currentPremium) {
      return {
        score: 50,
        verdict: 'UNKNOWN',
        color: '#888',
        icon: '❓',
        reason: 'Set your current premium to evaluate offers.',
        details: []
      };
    }

    const monthlySavings = currentPremium - offeredRate;
    const annualSavings = monthlySavings * 12;
    const savingsPercent = (monthlySavings / currentPremium) * 100;
    const targetDiff = offeredRate - targetRate;
    const targetMet = offeredRate <= targetRate;

    // Score calculation (0-100)
    let score = 0;
    const details = [];

    // Savings percentage scoring (0-40 points)
    if (savingsPercent >= 30) {
      score += 40;
      details.push({ icon: '🏆', text: `${savingsPercent.toFixed(1)}% savings — exceptional` });
    } else if (savingsPercent >= 20) {
      score += 32;
      details.push({ icon: '🔥', text: `${savingsPercent.toFixed(1)}% savings — great` });
    } else if (savingsPercent >= 15) {
      score += 25;
      details.push({ icon: '👍', text: `${savingsPercent.toFixed(1)}% savings — good` });
    } else if (savingsPercent >= 10) {
      score += 18;
      details.push({ icon: '🤏', text: `${savingsPercent.toFixed(1)}% savings — moderate` });
    } else if (savingsPercent >= 5) {
      score += 10;
      details.push({ icon: '😐', text: `${savingsPercent.toFixed(1)}% savings — weak` });
    } else if (savingsPercent > 0) {
      score += 5;
      details.push({ icon: '👎', text: `${savingsPercent.toFixed(1)}% savings — insulting` });
    } else {
      score += 0;
      details.push({ icon: '🚫', text: `No savings — rate increased or unchanged` });
    }

    // Target rate scoring (0-30 points)
    if (targetMet) {
      const beatBy = ((targetRate - offeredRate) / targetRate) * 100;
      if (beatBy > 5) {
        score += 30;
        details.push({ icon: '🎯', text: `Beat your target by ${beatBy.toFixed(1)}%!` });
      } else {
        score += 25;
        details.push({ icon: '✅', text: `Met your target rate of $${targetRate}/mo` });
      }
    } else {
      const missBy = ((offeredRate - targetRate) / targetRate) * 100;
      if (missBy <= 5) {
        score += 15;
        details.push({ icon: '🔶', text: `$${targetDiff.toFixed(2)}/mo above target — close` });
      } else if (missBy <= 15) {
        score += 8;
        details.push({ icon: '🔸', text: `$${targetDiff.toFixed(2)}/mo above target — push harder` });
      } else {
        score += 0;
        details.push({ icon: '🔴', text: `$${targetDiff.toFixed(2)}/mo above target — not acceptable` });
      }
    }

    // Competitor comparison scoring (0-20 points)
    if (cp.competitorRate) {
      const vCompetitor = offeredRate - cp.competitorRate;
      if (offeredRate <= cp.competitorRate) {
        score += 20;
        details.push({ icon: '💪', text: `Beats competitor rate of $${cp.competitorRate}/mo` });
      } else if (vCompetitor <= 10) {
        score += 12;
        details.push({ icon: '⚖️', text: `Within $${vCompetitor.toFixed(2)} of competitor — close enough to stay` });
      } else {
        score += 5;
        details.push({ icon: '📉', text: `Still $${vCompetitor.toFixed(2)}/mo more than competitor` });
      }
    } else {
      score += 10; // Neutral if no competitor data
    }

    // Trend bonus (0-10 points) — reward if getting progressively better offers
    if (this.evaluationHistory.length > 0) {
      const lastOffer = this.evaluationHistory[this.evaluationHistory.length - 1].offeredRate;
      if (offeredRate < lastOffer) {
        score += 10;
        details.push({ icon: '📊', text: `Rate dropped $${(lastOffer - offeredRate).toFixed(2)} since last offer — momentum!` });
      } else {
        score += 0;
        details.push({ icon: '⏸️', text: `Rate unchanged or increased from last offer` });
      }
    } else {
      score += 5;
    }

    // Determine verdict
    let verdict, color, icon, action;
    if (score >= 80) {
      verdict = 'ACCEPT';
      color = '#00E676';
      icon = '🟢';
      action = 'This is a strong deal. Lock it in — but verify coverage first!';
    } else if (score >= 60) {
      verdict = 'CONSIDER';
      color = '#FFD93D';
      icon = '🟡';
      action = 'Decent offer, but you can likely squeeze out more. Try one more push.';
    } else if (score >= 35) {
      verdict = 'PUSH';
      color = '#FF6B35';
      icon = '🟠';
      action = 'Not good enough. Deploy more tactics — escalate or use competitor card.';
    } else {
      verdict = 'REJECT';
      color = '#FF1744';
      icon = '🔴';
      action = 'Insulting offer. Escalate immediately or threaten cancellation.';
    }

    const evaluation = {
      score,
      verdict,
      color,
      icon,
      action,
      reason: `${icon} ${verdict} — Score: ${score}/100`,
      details,
      financials: {
        currentPremium,
        offeredRate,
        monthlySavings,
        annualSavings,
        savingsPercent,
        targetRate,
        targetMet,
        competitorRate: cp.competitorRate
      },
      offeredRate,
      timestamp: Date.now()
    };

    this.evaluationHistory.push(evaluation);
    return evaluation;
  }

  /**
   * Get the best offer so far
   */
  getBestOffer() {
    if (this.evaluationHistory.length === 0) return null;
    return this.evaluationHistory.reduce((best, curr) =>
      curr.score > best.score ? curr : best
    );
  }

  /**
   * Get evaluation trend
   */
  getTrend() {
    if (this.evaluationHistory.length < 2) return 'none';
    const last = this.evaluationHistory[this.evaluationHistory.length - 1].score;
    const prev = this.evaluationHistory[this.evaluationHistory.length - 2].score;
    if (last > prev) return 'improving';
    if (last < prev) return 'declining';
    return 'flat';
  }

  /**
   * Clear history
   */
  reset() {
    this.evaluationHistory = [];
  }
}

function evaluateDeal(offeredRate, customerProfile) {
  const evaluator = new DealEvaluator(customerProfile);
  return evaluator.evaluate(offeredRate);
}

export { DealEvaluator, evaluateDeal };
