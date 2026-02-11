/**
 * InsureShark 🦈 — Coverage Guard
 * Ensures required coverage is NEVER sacrificed for a lower price
 */

class CoverageGuard {
  constructor(requiredCoverage = {}) {
    this.requiredCoverage = requiredCoverage;
  }

  /**
   * Set the customer's required coverage
   * @param {Object} coverage - Object with coverage types and minimum values
   */
  setRequiredCoverage(coverage) {
    this.requiredCoverage = coverage;
  }

  /**
   * Check if a proposed offer maintains all required coverage
   * @param {Object} proposedCoverage - The coverage in the agent's offer
   * @returns {Object} - { safe: boolean, warnings: [], suggestions: [] }
   */
  checkCoverage(proposedCoverage) {
    const result = {
      safe: true,
      warnings: [],
      suggestions: [],
      dropped: [],
      reduced: []
    };

    if (!proposedCoverage || Object.keys(proposedCoverage).length === 0) {
      result.warnings.push({
        type: 'info',
        icon: '⚠️',
        message: 'Coverage details not specified in this offer. Ask the agent to confirm ALL coverage remains the same.',
        suggestion: '"Before I agree to anything, can you confirm that all my current coverage limits, deductibles, and included features remain exactly the same?"'
      });
      return result;
    }

    for (const [coverageType, requiredValue] of Object.entries(this.requiredCoverage)) {
      const proposed = proposedCoverage[coverageType];

      // Coverage completely removed
      if (proposed === undefined || proposed === null || proposed === false) {
        result.safe = false;
        result.dropped.push(coverageType);
        result.warnings.push({
          type: 'critical',
          icon: '🚫',
          message: `${this.formatCoverageName(coverageType)} has been REMOVED from this offer! You marked this as required.`,
          suggestion: `"I need ${this.formatCoverageName(coverageType)} maintained in my policy. What's the price with that coverage included?"`
        });
      }
      // Coverage reduced below required minimum
      else if (typeof requiredValue === 'number' && typeof proposed === 'number' && proposed < requiredValue) {
        result.safe = false;
        result.reduced.push({ type: coverageType, from: requiredValue, to: proposed });
        result.warnings.push({
          type: 'warning',
          icon: '⚠️',
          message: `${this.formatCoverageName(coverageType)} reduced from $${requiredValue.toLocaleString()} to $${proposed.toLocaleString()}. You required at least $${requiredValue.toLocaleString()}.`,
          suggestion: `"I need my ${this.formatCoverageName(coverageType)} to stay at $${requiredValue.toLocaleString()} minimum. Please adjust the quote accordingly."`
        });
      }
      // Deductible increased (higher deductible = less coverage protection)
      else if (coverageType.includes('deductible') && typeof proposed === 'number' && proposed > requiredValue) {
        result.warnings.push({
          type: 'caution',
          icon: '💡',
          message: `${this.formatCoverageName(coverageType)} increased from $${requiredValue.toLocaleString()} to $${proposed.toLocaleString()}. This lowers your premium but increases out-of-pocket costs.`,
          suggestion: `Only accept this if you're comfortable paying $${proposed.toLocaleString()} out of pocket in case of a claim.`
        });
      }
    }

    if (result.safe && result.warnings.length === 0) {
      result.suggestions.push({
        icon: '✅',
        message: 'All required coverage is maintained. This offer is safe to consider.'
      });
    }

    return result;
  }

  /**
   * Generate a coverage verification script for the customer to send
   */
  generateVerificationScript() {
    const coverageList = Object.entries(this.requiredCoverage)
      .map(([type, value]) => `- ${this.formatCoverageName(type)}: ${typeof value === 'number' ? '$' + value.toLocaleString() : value}`)
      .join('\n');

    return `Before I accept, I need you to confirm that my policy will still include the following:\n\n${coverageList}\n\nCan you verify each of these is maintained at these levels or better?`;
  }

  /**
   * Compare two coverage objects
   */
  compareCoverage(current, proposed) {
    const comparison = [];
    const allKeys = new Set([...Object.keys(current || {}), ...Object.keys(proposed || {})]);

    for (const key of allKeys) {
      const curr = current?.[key];
      const prop = proposed?.[key];
      let status;

      if (curr === prop) status = 'same';
      else if (prop === undefined) status = 'removed';
      else if (curr === undefined) status = 'added';
      else if (typeof curr === 'number' && typeof prop === 'number') {
        if (key.includes('deductible')) {
          status = prop > curr ? 'worse' : 'better';
        } else {
          status = prop > curr ? 'better' : 'worse';
        }
      } else {
        status = 'changed';
      }

      comparison.push({
        type: key,
        name: this.formatCoverageName(key),
        current: curr,
        proposed: prop,
        status: status,
        icon: { same: '➡️', removed: '🚫', added: '✅', better: '📈', worse: '📉', changed: '🔄' }[status]
      });
    }

    return comparison;
  }

  /**
   * Format coverage type names for display
   */
  formatCoverageName(type) {
    const names = {
      'bodilyInjury': 'Bodily Injury Liability',
      'propertyDamage': 'Property Damage Liability',
      'collision': 'Collision Coverage',
      'comprehensive': 'Comprehensive Coverage',
      'uninsuredMotorist': 'Uninsured Motorist',
      'underinsuredMotorist': 'Underinsured Motorist',
      'medicalPayments': 'Medical Payments',
      'personalInjury': 'Personal Injury Protection (PIP)',
      'rentalReimbursement': 'Rental Reimbursement',
      'roadsideAssistance': 'Roadside Assistance',
      'gapCoverage': 'Gap Coverage',
      'collisionDeductible': 'Collision Deductible',
      'comprehensiveDeductible': 'Comprehensive Deductible',
      'umbrellaPolicy': 'Umbrella Policy',
      'dwelling': 'Dwelling Coverage',
      'personalProperty': 'Personal Property',
      'liability': 'Liability Coverage',
      'lossOfUse': 'Loss of Use',
      'waterDamage': 'Water Damage',
      'windHail': 'Wind & Hail'
    };
    return names[type] || type.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase()).trim();
  }
}

export { CoverageGuard };
