// ===== INSURESHARK — GEMINI AI CLIENT (via Cloudflare Worker Proxy) =====
// All requests go through YOUR backend — API key never exposed to users.
//
// FIX: Added buildSystemPrompt() function (was called but never defined here)
// FIX: Added chrome.storage.onChanged listener so agent messages auto-trigger analysis
// FIX: Added health check on init with graceful fallback

class GeminiClient {
  constructor() {
    // ⬇️ Replace with your deployed Cloudflare Worker URL after running: wrangler deploy
    // Then run: wrangler secret put GEMINI_API_KEY
    this.workerUrl = 'https://insureshark-api.insureshark.workers.dev';
    this.conversationHistory = [];
    this.systemPrompt = '';
    this.customerProfile = null;
    this.isReady = false;
    this._storageListener = null;
  }

  // Initialize with customer profile
  init(customerProfile) {
    this.customerProfile = customerProfile;
    this.systemPrompt = buildSystemPrompt(customerProfile);
    this.conversationHistory = [];
    this.isReady = true;

    // Listen for agent messages auto-relayed via storage (from content.js → background → storage)
    this._startStorageListener();

    return true;
  }

  // Listen for agent messages forwarded via chrome.storage (the reliable relay pattern)
  _startStorageListener() {
    if (this._storageListener) {
      chrome.storage.onChanged.removeListener(this._storageListener);
    }
    this._storageListener = (changes, area) => {
      if (area !== 'local') return;
      if (changes.agentMessage) {
        const { text } = changes.agentMessage.newValue || {};
        if (text && typeof window._onAgentMessageFromChat === 'function') {
          window._onAgentMessageFromChat(text);
        }
      }
      if (changes.chatDetected) {
        if (typeof window._onChatDetected === 'function') {
          window._onChatDetected(changes.chatDetected.newValue);
        }
      }
    };
    chrome.storage.onChanged.addListener(this._storageListener);
  }

  // Analyze an agent's message and generate counter-strategies
  async analyze(agentMessage, negotiationPhase) {
    if (!this.isReady) {
      throw new Error('AI not initialized. Start a negotiation first.');
    }

    const phaseContext = `[Current negotiation phase: ${negotiationPhase || 'OPENING'}]`;
    const userMsg = `The insurance agent just said: "${agentMessage}"\n\n${phaseContext}\n\nAnalyze their tactic and give me 3 powerful counter-responses.`;

    this.conversationHistory.push({
      role: 'user',
      parts: [{ text: userMsg }]
    });

    try {
      const response = await this.callWorker(this.conversationHistory);
      this.conversationHistory.push({
        role: 'model',
        parts: [{ text: response }]
      });
      // Dismiss any prior error
      window.dispatchEvent(new CustomEvent('insureshark-ai-ok'));
      return this.parseResponse(response);
    } catch (err) {
      // Notify UI of the failure
      window.dispatchEvent(new CustomEvent('insureshark-ai-error', { detail: err.message }));
      throw err;
    }
  }

  // Generate opening strategy
  async generateOpening(customerProfile) {
    if (!this.isReady) return null;

    const cp = customerProfile || this.customerProfile;
    const msg = `Based on my profile, generate 3 powerful opening statements I should use when I contact ${cp.company} to negotiate my ${cp.insuranceType || 'auto'} insurance rate.
My current rate is $${cp.currentPremium}/month, my target is $${cp.targetRate}/month, and ${cp.competitor || cp.competitorName || 'a competitor'} quoted me $${cp.competitorRate}/month.
I've been a customer for ${cp.yearsAsCustomer || cp.yearsCustomer || '5+'} years with ${cp.claimsCount || '0'} claims.
Respond in the JSON format specified.`;

    this.conversationHistory.push({ role: 'user', parts: [{ text: msg }] });

    try {
      const response = await this.callWorker(this.conversationHistory);
      this.conversationHistory.push({ role: 'model', parts: [{ text: response }] });
      return this.parseResponse(response);
    } catch (err) {
      console.error('AI opening error:', err);
      window.dispatchEvent(new CustomEvent('insureshark-ai-error', { detail: err.message }));
      return null;
    }
  }

  // Generate a post-session savings summary
  async generateSummary(sessionData) {
    if (!this.isReady) return null;
    const { originalPremium, bestOffer, savings, tacticsUsed, duration } = sessionData;
    const msg = `I just finished negotiating my insurance rate. 
Original: $${originalPremium}/month. Best offer received: $${bestOffer || originalPremium}/month.
Monthly savings: $${savings || 0}. Annual savings: $${(savings || 0) * 12}.
Tactics used: ${tacticsUsed} tactics over ${duration} minutes.

Give me: (1) A letter grade A-F for the negotiation outcome, (2) what I did well, (3) what I could improve next time, (4) one insider tip.
Respond in JSON: { "grade": "...", "didWell": "...", "improve": "...", "tip": "..." }`;

    try {
      const response = await this.callWorker([{ role: 'user', parts: [{ text: msg }] }]);
      return JSON.parse(response);
    } catch (err) {
      return null;
    }
  }

  // Call the Cloudflare Worker proxy
  async callWorker(history) {
    const body = {
      systemPrompt: this.systemPrompt,
      contents: history,
      generationConfig: {
        temperature: 0.85,
        topP: 0.95,
        topK: 40,
        maxOutputTokens: 2048,
        responseMimeType: 'application/json'
      }
    };

    const res = await fetch(`${this.workerUrl}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      if (res.status === 429) throw new Error('Too many requests. Wait a moment and try again.');
      if (res.status === 500 && errorData.error?.includes('not configured')) {
        throw new Error('AI backend not configured. Deploy the Cloudflare Worker and set GEMINI_API_KEY.');
      }
      throw new Error(errorData.error || `Server error: ${res.status}`);
    }

    const data = await res.json();
    if (!data.result) throw new Error('Empty response from AI.');
    return data.result;
  }

  // Parse the JSON response from Gemini
  parseResponse(raw) {
    try {
      const parsed = JSON.parse(raw);
      return {
        agentTactic: parsed.agentTactic || 'Unknown Tactic',
        agentTacticExplain: parsed.agentTacticExplain || '',
        threatLevel: parsed.threatLevel || 5,
        responses: (parsed.responses || []).map(r => ({
          name: r.name || 'Counter',
          script: r.script || '',
          intensity: r.intensity || 'firm',
          effectiveness: r.effectiveness || 5
        })),
        nextMove: parsed.nextMove || '',
        discountsToAsk: parsed.discountsToAsk || [],
        insiderTip: parsed.insiderTip || '',
        raw
      };
    } catch (e) {
      // Non-JSON response — wrap it
      return {
        agentTactic: 'AI Analysis',
        agentTacticExplain: '',
        threatLevel: 5,
        responses: [{
          name: 'AI Suggestion',
          script: raw.replace(/```json|```/g, '').trim(),
          intensity: 'firm',
          effectiveness: 7
        }],
        nextMove: '',
        discountsToAsk: [],
        insiderTip: '',
        raw
      };
    }
  }

  reset() {
    this.conversationHistory = [];
  }

  async healthCheck() {
    try {
      const res = await fetch(`${this.workerUrl}/health`, { signal: AbortSignal.timeout(5000) });
      const data = await res.json();
      return data.status === 'ok';
    } catch {
      return false;
    }
  }

  destroy() {
    if (this._storageListener) {
      chrome.storage.onChanged.removeListener(this._storageListener);
    }
  }
}

// ===== SYSTEM PROMPT BUILDER =====
// FIX: This was called in init() but never defined in this file
function buildSystemPrompt(profile) {
  const cp = profile || {};
  const insuranceType = (cp.insuranceType || 'auto').toUpperCase();
  const company = cp.company || 'the insurance company';
  const currentPremium = cp.currentPremium ? `$${cp.currentPremium}/month` : 'an unknown amount';
  const targetRate = cp.targetRate ? `$${cp.targetRate}/month` : '20-25% less than current';
  const competitor = cp.competitor || cp.competitorName || 'a competing carrier';
  const competitorRate = cp.competitorRate ? `$${cp.competitorRate}/month` : 'a lower rate';
  const years = cp.yearsAsCustomer || cp.yearsCustomer || '5+';
  const claims = cp.claimsCount || '0';
  const state = cp.state || 'the customer\'s state';

  return `You are InsureShark — an expert insurance negotiation AI co-pilot.

CUSTOMER PROFILE:
- Insurance type: ${insuranceType}
- Current insurer: ${company}  
- Current premium: ${currentPremium}
- Target premium: ${targetRate}
- Tenure: ${years} years as a customer
- Claims history: ${claims} claims
- Competitor quote: ${competitor} offered ${competitorRate}
- State: ${state}

YOUR JOB:
When the customer shares what an insurance agent said, you must:
1. Identify the agent's TACTIC (stalling, deflection, false urgency, pricing authority, etc.)
2. Rate the THREAT LEVEL 1-10 (how much leverage the agent has)
3. Provide 3 counter-RESPONSES ordered by intensity (polite → firm → aggressive)
4. Give an INSIDER TIP the customer might not know
5. Suggest DISCOUNTS to ask about that may apply

ALWAYS respond in this exact JSON format:
{
  "agentTactic": "Name of the tactic (e.g., 'False Floor Pricing')",
  "agentTacticExplain": "1-2 sentences explaining what the agent is doing and why",
  "threatLevel": 6,
  "responses": [
    {
      "name": "Polite Push",
      "script": "Exact words the customer should say",
      "intensity": "polite",
      "effectiveness": 6
    },
    {
      "name": "Firm Demand",
      "script": "Exact words — firmer tone",
      "intensity": "firm",
      "effectiveness": 8
    },
    {
      "name": "Nuclear Option",
      "script": "Exact words — maximum pressure",
      "intensity": "aggressive",
      "effectiveness": 9
    }
  ],
  "nextMove": "What the customer should do next after sending any of these responses",
  "discountsToAsk": ["Discount 1", "Discount 2"],
  "insiderTip": "One insider secret about how insurance company retention actually works"
}

IMPORTANT RULES:
- Scripts must be word-for-word ready to paste into a chat or say on a call
- Never suggest reducing coverage to lower price unless customer explicitly asks
- Always remind to get changes confirmed IN WRITING
- For ${company} specifically: focus on their retention department's known flexibility
- In ${state}: mention relevant consumer rights if applicable
- Keep scripts under 4 sentences each — agents tune out long messages`;
}

// Global instance
const gemini = new GeminiClient();
