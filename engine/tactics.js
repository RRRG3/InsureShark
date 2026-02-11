/**
 * InsureShark 🦈 — Tactics Library
 * 12 hardball negotiation tactics with response templates
 * Each tactic has: opening, follow-ups, counter-objections, and escalation triggers
 */

const TACTICS = {
  COMPETITOR_CARD: {
    id: "competitor_card",
    name: "The Competitor Card",
    icon: "🃏",
    intensity: 7,
    phase: ["PRESSURE", "ESCALATION"],
    description: "Leverage competitor quotes to force price matching",
    templates: {
      opening: [
        "I've been doing some research and I received a quote from {competitor} for ${competitorRate}/month for the same coverage level. That's ${savings} less than what I'm currently paying with you. I'd really like to stay, but I need you to match or beat that rate.",
        "Before we continue, I should mention that {competitor} has offered me a rate of ${competitorRate}/month with comparable coverage. I'm seriously considering switching unless we can work something out today.",
        "I have competing quotes in front of me right now. {competitor} is offering ${competitorRate}/month. I'd prefer not to go through the hassle of switching, but ${savings}/month in savings is hard to ignore.",
      ],
      followUp: [
        "I understand you may not be able to match exactly, but I need to see a significant reduction. What's the best you can offer?",
        "That's not quite competitive with what I've been quoted elsewhere. Can you do better?",
        "I appreciate the effort, but that still leaves a gap of ${gap}/month compared to my other quote. Let's close that gap.",
      ],
      counterObjections: {
        coverage_different:
          "I've compared the coverage line by line. The limits and deductibles are equivalent. This is an apples-to-apples comparison.",
        cant_match:
          "I understand there are limits to what you can do. In that case, I may need to proceed with the competing offer. Unless there's someone else I can speak with who has more flexibility?",
        special_offer:
          "I appreciate that, but I was hoping for something more competitive. I'm looking at a ${savings} difference here.",
      },
    },
  },

  LOYALTY_PLAY: {
    id: "loyalty_play",
    name: "The Loyalty Play",
    icon: "🤝",
    intensity: 5,
    phase: ["OPENING", "PRESSURE"],
    description: "Leverage years of loyalty and clean record",
    templates: {
      opening: [
        "I've been a loyal customer for {years} years now, and in all that time I've had {claims} claims. I was surprised to see my premium increase by ${increase}. I'd like to understand why a long-standing customer with a clean record isn't being rewarded for their loyalty.",
        "I want to start by saying I've valued my relationship with {company} over the past {years} years. Zero accidents, zero claims, always paid on time. So you can imagine my frustration when I saw my premium jump to ${currentPremium}.",
        "Can you pull up my account history? You'll see {years} years of on-time payments and a spotless record. I think that kind of loyalty deserves a better rate than ${currentPremium}/month.",
      ],
      followUp: [
        "I believe long-term customers with clean records should be getting better rates, not worse. What loyalty or longevity discounts are available to me?",
        "Surely there's a loyalty retention program for customers who've been with you this long without any issues?",
        "I know you value customer retention. Losing a {years}-year customer over a rate increase doesn't make business sense for either of us.",
      ],
      counterObjections: {
        rates_went_up:
          "I understand rates change, but a loyal customer with no claims shouldn't be absorbing the same increases as high-risk drivers. There should be a loyalty adjustment.",
        already_discounted:
          "I appreciate that, but my rate still went up. If I'm already getting a loyalty discount and my premium is increasing, then the discount clearly isn't keeping pace.",
        nothing_available:
          "That's disappointing to hear. In that case, I'd like to explore what options a retention specialist might have.",
      },
    },
  },

  CANCELLATION_BLUFF: {
    id: "cancellation_bluff",
    name: "The Cancellation Threat",
    icon: "💀",
    intensity: 9,
    phase: ["PRESSURE", "ESCALATION"],
    description: "Threaten to cancel and switch — forces retention offers",
    templates: {
      opening: [
        "I've decided to cancel my policy effective {cancelDate}. Before I do, I wanted to give you one last opportunity to retain me as a customer. Is there anything you can offer to change my mind?",
        "I'm going to be straightforward — I'm prepared to switch to another provider today. My current rate of ${currentPremium} doesn't reflect my value as a customer. What can you do to keep me?",
        "I've already started the process of switching to {competitor}. I have my new policy quote ready to go. Is there any reason I should stay?",
      ],
      followUp: [
        "I appreciate you trying, but that's not enough to keep me. I can get ${competitorRate} elsewhere. Either we get close to that number or I need to proceed with my cancellation.",
        "I understand your constraints, but I'm comparing this to real alternatives I have today. I need a more substantial reduction.",
        "Can you transfer me to your cancellation or retention department? They may have different offers available.",
      ],
      counterObjections: {
        gap_coverage:
          "I've already lined up a new policy to start immediately, so there won't be any gap. I just need my cancellation processed unless you can offer something better.",
        early_cancel_fee:
          "Can you point me to where that fee is stated in my policy? I'd like to understand the terms. Also, even with a fee, I'd still save money by switching.",
        lose_tenure:
          "I understand that, and it's not a decision I'm making lightly. But ${savings}/year in savings outweighs starting fresh. Unless you can close that gap.",
      },
    },
  },

  RETENTION_TRANSFER: {
    id: "retention_transfer",
    name: "Retention Department",
    icon: "📞",
    intensity: 8,
    phase: ["ESCALATION"],
    description: "Request transfer to retention team who have deeper discounts",
    templates: {
      opening: [
        "I appreciate your help, but I think I need to speak with your retention or loyalty department. They may have access to offers that aren't available at this level.",
        "I'd like to be transferred to your cancellation department, please. I want to discuss my options for either reducing my rate or ending my policy.",
        "Before I make a final decision, I'd like to speak with someone in customer retention who specializes in keeping long-term customers.",
      ],
      followUp: [
        "Thank you for the transfer. I was speaking with a representative about my rate of ${currentPremium}/month, which I believe is too high for my risk profile. I'm exploring other options and I'd like to know what you can do to keep me.",
        "I understand you have more flexibility with pricing. I've been a customer for {years} years with no claims. I need a rate that reflects that.",
        "What retention offers do you currently have available? I'm looking for a meaningful reduction, not a token discount.",
      ],
      counterObjections: {
        no_retention_dept:
          "I understand. In that case, may I speak with a supervisor who has authority to adjust rates beyond standard pricing?",
        already_best_rate:
          "I find it hard to believe there's no flexibility. I've seen other customers in similar situations get significant retention offers. Can you check what's available in your system?",
        will_review:
          "I appreciate that, but I need a resolution today. I have competing offers that expire soon.",
      },
    },
  },

  SUPERVISOR_ESCALATION: {
    id: "supervisor_escalation",
    name: "Supervisor Escalation",
    icon: "⬆️",
    intensity: 8,
    phase: ["ESCALATION"],
    description:
      "Request a supervisor with more authority to approve discounts",
    templates: {
      opening: [
        "I appreciate your help, but I feel we've reached the limit of what you're able to offer. Could I please speak with a supervisor who has more authority over pricing adjustments?",
        "I understand you're working within your guidelines. However, I believe my situation warrants an exception. Is there a supervisor available who can review my account?",
        "I don't want to take up more of your time if you're unable to make further adjustments. Can you please escalate this to a manager?",
      ],
      followUp: [
        "Thank you for speaking with me. I've been trying to resolve a rate increase of ${increase}/month. My agent wasn't able to bring it down enough. I'm hoping you have more flexibility.",
        "As a supervisor, I trust you have a broader view of what's possible. I'm a {years}-year customer with a clean record paying ${currentPremium}/month. I believe that's too high.",
        "I'm at the point where I need to make a decision today. I have alternative quotes at ${competitorRate}. What's the best you can authorize?",
      ],
      counterObjections: {
        same_answer:
          "I understand, but with all due respect, I'm not satisfied with this outcome. What is the formal process for filing a complaint about rate increases?",
        no_supervisor:
          "Is there a customer advocacy team or ombudsman I can contact? I'd like to exhaust all options before switching providers.",
        callback:
          "I'd prefer to resolve this now if possible. I have competing offers that require a decision today.",
      },
    },
  },

  REGULATORY_CARD: {
    id: "regulatory_card",
    name: "The Regulatory Card",
    icon: "⚖️",
    intensity: 9,
    phase: ["ESCALATION"],
    description: "Cite state insurance regulations and consumer rights",
    templates: {
      opening: [
        "Under {state} insurance regulations, I'm entitled to a written explanation for any premium increase. Can you provide that documentation?",
        "I've reviewed my state's Department of Insurance guidelines. I understand I have the right to request a detailed breakdown of the factors that led to my rate increase. Can you walk me through each factor?",
        "I'd like to understand whether this rate increase was filed with and approved by the {state} Department of Insurance. Can you confirm that?",
      ],
      followUp: [
        "If this increase can't be justified by individual risk factors on my account, I'd like to file a formal complaint with the state insurance commissioner. But first, I'd prefer we resolve this between us.",
        "I'm aware that {state} has regulations around unfair rate discrimination. I want to make sure my increase is based on legitimate risk factors and not just a blanket increase.",
        "Can you provide me with the loss ratio data that justifies this increase for my specific risk category?",
      ],
      counterObjections: {
        state_approved:
          "I understand it was approved at the market level, but that doesn't mean my individual rate should increase at the same percentage. My risk profile hasn't changed — my rate shouldn't have either.",
        thats_policy:
          "I appreciate that it's standard procedure, but I still have the right as a consumer to negotiate and to file a complaint if I believe the increase is unjustified.",
        cant_share:
          "I understand there may be proprietary information, but I'm entitled to understand the specific factors affecting MY premium. That's my data.",
      },
    },
  },

  BUNDLE_PROBE: {
    id: "bundle_probe",
    name: "The Bundle Probe",
    icon: "📦",
    intensity: 4,
    phase: ["INFORMATION", "PRESSURE"],
    description: "Uncover hidden bundling and multi-policy discounts",
    templates: {
      opening: [
        "Before we go further, can you run a full discount audit on my account? I want to make sure every available discount is applied — multi-car, multi-policy, homeowner, professional association, alumni, military, anything.",
        "I have {otherPolicies} other policies that could potentially be bundled. What kind of multi-policy discount would that generate?",
        "What's the maximum discount stack I can get? I want to combine every eligible discount — safe driver, low mileage, anti-theft, good credit, paperless billing, automatic payment, everything.",
      ],
      followUp: [
        "Can you also check if I qualify for any occupational or affinity group discounts? I work in {occupation}.",
        "What about usage-based or telematics discounts? If my driving data proves I'm a low-risk driver, how much could I save?",
        "Are there any new discounts or programs that have been introduced since my last renewal that I might not be taking advantage of?",
      ],
      counterObjections: {
        already_applied:
          "Can you list out exactly which discounts are currently applied? I want to verify none have dropped off during the renewal.",
        not_eligible:
          "What would I need to do to become eligible? Sometimes a small change, like adding a dashcam or going paperless, can unlock savings.",
        minimal_savings:
          "Even a small amount helps. But combined with other adjustments, it adds up. Let's keep going.",
      },
    },
  },

  DEDUCTIBLE_TRADE: {
    id: "deductible_trade",
    name: "The Deductible Trade",
    icon: "🔄",
    intensity: 3,
    phase: ["PRESSURE", "CLOSE"],
    description:
      "Trade higher deductible for lower premium without losing coverage",
    templates: {
      opening: [
        "I'm willing to increase my deductible from ${currentDeductible} to ${newDeductible} if it means a meaningful reduction in my premium. What would that save me?",
        "Let's adjust my deductible. I know raising it can significantly lower my monthly payment. Can you run the numbers for a ${newDeductible} deductible?",
        "Since I have a clean driving record and rarely make claims, a higher deductible makes sense for me. Show me the savings at ${newDeductible}.",
      ],
      followUp: [
        "That's a good start. Now combine that deductible change with the other discounts we've discussed. What's my new total?",
        "Can we also look at adjusting liability limits to optimized levels without being underinsured?",
        "If I raise my deductible AND add a bundled policy, what's the combined impact on my premium?",
      ],
      counterObjections: {
        risk_warning:
          "I understand the out-of-pocket risk. But with my clean record and emergency fund, I'm comfortable with a higher deductible in exchange for monthly savings.",
        small_savings:
          "That seems low for a significant deductible increase. Let me compare that to what other carriers offer for the same deductible level.",
        max_already:
          "Okay, then let's focus on other areas where we can reduce the premium.",
      },
    },
  },

  GOOD_DRIVER: {
    id: "good_driver",
    name: "The Safe Driver Card",
    icon: "🏆",
    intensity: 4,
    phase: ["OPENING", "INFORMATION"],
    description:
      "Leverage clean driving record for maximum safe driver discounts",
    templates: {
      opening: [
        "Can you confirm what safe driver discounts are applied to my account? I've had a clean driving record for {cleanYears} years — no accidents, no tickets, no claims.",
        "My MVR report is spotless. I should be in your lowest risk tier. Is my premium reflecting that, or is there a safe driver discount that's not yet applied?",
        "I understand that drivers with clean records like mine typically qualify for preferred or standard-plus rates. Can you verify I'm in the correct rating tier?",
      ],
      followUp: [
        "If my driving record is this clean, why isn't my premium lower? What other factors are driving it up?",
        "Do you offer accident forgiveness or early claim-free rewards? After {cleanYears} years of zero claims, I should be benefiting from those.",
        "What would I need to do to move into an even better rate tier? Defensive driving course? Telematics device?",
      ],
      counterObjections: {
        other_factors:
          "I understand other factors exist, but my driving record should be the primary weight. A clean record for {cleanYears} years should outweigh general market increases.",
        already_applied:
          "If the safe driver discount is already applied and my rate still increased, then the discount isn't meaningful enough. What else can be done?",
        area_rates:
          "I can't control where I live, but I can control where I buy insurance. Other carriers in my area are quoting me lower.",
      },
    },
  },

  ANNUAL_PAYMENT: {
    id: "annual_payment",
    name: "Annual Payment Discount",
    icon: "💳",
    intensity: 2,
    phase: ["INFORMATION", "CLOSE"],
    description: "Switch to annual payment for additional savings",
    templates: {
      opening: [
        "What discount do I get for paying my premium annually instead of monthly? I'm willing to pay upfront if the savings are worth it.",
        "I'd like to switch to annual billing if there's a meaningful discount. What would my rate be if I paid the full year today?",
        "I know monthly payments usually include fees or higher rates. What's the actual cost difference between monthly and annual billing?",
      ],
      followUp: [
        "That's a start. Combined with the other adjustments we've discussed, what's my new total annual premium?",
        "Are there any additional discounts for autopay combined with annual billing?",
        "Can you also apply paperless billing? Every bit of savings counts.",
      ],
      counterObjections: {
        small_difference:
          "Even 5-10% adds up over time. Let's combine it with other savings and see where we land.",
        no_discount:
          "Really? Most carriers offer 5-15% for annual payment. That's surprising. Let me note that as another reason competing offers look more attractive.",
      },
    },
  },

  SILENCE_PRESSURE: {
    id: "silence_pressure",
    name: "The Strategic Pause",
    icon: "🤫",
    intensity: 6,
    phase: ["PRESSURE", "ESCALATION"],
    description:
      "Create urgency by threatening to think about it / shop around",
    templates: {
      opening: [
        "I need to take some time to review my options. I have several competing quotes and I want to make the best decision. I'll be making my choice within the next 24 hours.",
        "Let me be honest — I'm not ready to commit to staying at this rate. I've got some other offers to review. Is this the absolute best you can do before I go?",
        "I think I need to shop around a bit more before I make a decision. Unless you can give me a reason to decide right now?",
      ],
      followUp: [
        "Before I go, is there anything else — any final offer — you'd like to put on the table?",
        "I want to give you every opportunity to keep me as a customer. But the ball is in your court right now.",
        "I'm going to sleep on this. If you can come back with something better tomorrow, I'm open to hearing it. Otherwise, I'll be moving forward with a different provider.",
      ],
      counterObjections: {
        urgency_to_keep:
          "I appreciate the urgency. But I need the numbers to make sense. What's your final offer?",
        cant_hold_rate:
          "If the rate can't be held, then I need to move quickly. Give me your best number right now.",
        already_best:
          "If this truly is the best, then I need to compare it seriously against my other quotes. I'll get back to you.",
      },
    },
  },

  FINAL_OFFER: {
    id: "final_offer",
    name: "The Final Offer",
    icon: "🔨",
    intensity: 10,
    phase: ["CLOSE"],
    description: "Lock in the deal with final ultimatum",
    templates: {
      opening: [
        "We've been going back and forth, and I appreciate your time. Here's where I am: I need my premium at or below ${targetRate}/month with my current coverage maintained. Can you make that happen, yes or no?",
        "I'm ready to make a decision right now. ${targetRate}/month is my number. If you can hit that, I'll renew today and we're done. If not, I have a competing policy ready to activate.",
        "This is my final ask: ${targetRate}/month, same coverage, same deductibles. I think that's fair given my {years} years of loyalty and clean record. What do you say?",
      ],
      followUp: [
        "I'm glad we could work this out. Can I get a confirmation number and a summary of the new rate and coverage details in writing?",
        "Before I confirm, let me verify: all my current coverage limits and deductibles remain the same, correct? And this rate is locked for the full policy term?",
        "Thank you. I'd also like a written confirmation email showing the new premium of ${newRate}/month, effective {effectiveDate}.",
      ],
      counterObjections: {
        cant_reach:
          "I understand. In that case, what IS the absolute lowest you can go? Give me your final number and I'll decide.",
        close_but_not_exact:
          "How close can you get? If we're within $10-15 of my target, I can potentially work with that. But I need to see full coverage maintained.",
        need_approval:
          "I understand it needs approval. Can you submit it now and get back to me within the hour? I need to make my decision today.",
      },
    },
  },
};

/**
 * Get tactics appropriate for the current negotiation phase
 */
function getTacticsForPhase(phase) {
  return Object.values(TACTICS).filter((t) => t.phase.includes(phase));
}

/**
 * Get a specific tactic by ID
 */
function getTacticById(id) {
  return Object.values(TACTICS).find((t) => t.id === id);
}

/**
 * Get all tactics sorted by intensity
 */
function getAllTacticsSorted() {
  return Object.values(TACTICS).sort((a, b) => a.intensity - b.intensity);
}

/**
 * Fill template variables with actual values
 */
function fillTemplate(template, variables) {
  let filled = template;
  for (const [key, value] of Object.entries(variables)) {
    filled = filled.replace(new RegExp(`\\{${key}\\}`, "g"), value);
    filled = filled.replace(new RegExp(`\\$\\{${key}\\}`, "g"), `$${value}`);
  }
  return filled;
}

/**
 * Get random template from a tactic
 */
function getRandomTemplate(tacticId, type, variables = {}) {
  const tactic = getTacticById(tacticId);
  if (!tactic) return null;
  const templates = tactic.templates[type];
  if (!templates || templates.length === 0) return null;
  const template = templates[Math.floor(Math.random() * templates.length)];
  return fillTemplate(template, variables);
}

export {
  TACTICS,
  getTacticsForPhase,
  getTacticById,
  getAllTacticsSorted,
  fillTemplate,
  getRandomTemplate,
};
