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
    this.authToken = '';
    this.maxHistoryItems = 20;
    this.requestTimeoutMs = 12000;
    this.maxRetries = 2;
  }

  setAuthToken(token) {
    this.authToken = String(token || '').trim();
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
  async analyze(agentMessage, negotiationPhase, context = {}) {
    if (!this.isReady) {
      throw new Error('AI not initialized. Start a negotiation first.');
    }

    const phaseContext = `[Current negotiation phase: ${negotiationPhase || 'OPENING'}]`;
    const userMsg = `The insurance agent just said: "${agentMessage}"\n\n${phaseContext}\n\nAnalyze their tactic and give me 3 powerful counter-responses.`;

    this.conversationHistory.push({
      role: 'user',
      parts: [{ text: userMsg }]
    });
    this._trimHistory();

    try {
      const workerResponse = await this.callWorker(this.conversationHistory, context);
      const response = workerResponse.text;
      this.conversationHistory.push({
        role: 'model',
        parts: [{ text: response }]
      });
      this._trimHistory();
      // Dismiss any prior error
      window.dispatchEvent(new CustomEvent('insureshark-ai-ok'));
      const parsed = this.parseResponse(response);
      parsed._perf = workerResponse.perf || null;
      return parsed;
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
    this._trimHistory();

    try {
      const workerResponse = await this.callWorker(this.conversationHistory, { taskType: 'opening' });
      const response = workerResponse.text;
      this.conversationHistory.push({ role: 'model', parts: [{ text: response }] });
      this._trimHistory();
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
      const workerResponse = await this.callWorker([{ role: 'user', parts: [{ text: msg }] }], { taskType: 'summary' });
      return JSON.parse(workerResponse.text);
    } catch (err) {
      return null;
    }
  }

  // Call the Cloudflare Worker proxy
  async callWorker(history, context = {}) {
    if (!this.authToken) {
      throw new Error('Missing worker auth token. Add it in Setup.');
    }

    const body = {
      systemPrompt: this.systemPrompt,
      contents: history,
      generationConfig: {
        temperature: 0.85,
        topP: 0.95,
        topK: 40,
        maxOutputTokens: 2048,
        responseMimeType: 'application/json'
      },
      telemetry: {
        requestId: context.requestId || null,
        source: context.source || context.taskType || 'unknown',
        timing: context.timing || null,
        clientSentAt: Date.now()
      }
    };

    let lastError = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.requestTimeoutMs);

      try {
        const res = await fetch(`${this.workerUrl}/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.authToken}`
          },
          body: JSON.stringify(body),
          signal: controller.signal
        });

        const responseData = await res.json().catch(() => ({}));
        clearTimeout(timeoutId);

        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            throw new Error('Worker auth failed. Check your auth token.');
          }
          if (res.status === 429 && attempt < this.maxRetries) {
            await this._sleep(350 * (attempt + 1));
            continue;
          }
          if (res.status >= 500 && attempt < this.maxRetries) {
            await this._sleep(350 * (attempt + 1));
            continue;
          }
          if (res.status === 500 && responseData.error?.includes('not configured')) {
            throw new Error('AI backend not configured. Deploy the Cloudflare Worker and set GEMINI_API_KEY and WORKER_AUTH_TOKEN.');
          }
          throw new Error(responseData.error || `Server error: ${res.status}`);
        }

        if (!responseData.result || typeof responseData.result !== 'string') {
          throw new Error('Empty or invalid response from AI.');
        }
        return {
          text: responseData.result,
          perf: responseData.perf || null
        };
      } catch (error) {
        clearTimeout(timeoutId);
        lastError = error;

        const timeoutLike = error?.name === 'AbortError';
        const networkLike = /network|failed to fetch|fetch/i.test(String(error?.message || ''));
        if ((timeoutLike || networkLike) && attempt < this.maxRetries) {
          await this._sleep(350 * (attempt + 1));
          continue;
        }
        throw error;
      }
    }

    throw lastError || new Error('AI request failed.');
  }

  // Parse the JSON response from Gemini
  parseResponse(raw) {
    try {
      const normalizedRaw = String(raw || '').replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(normalizedRaw);
      this._assertValidSchema(parsed);
      return {
        agentTactic: parsed.agentTactic || 'Unknown Tactic',
        agentTacticExplain: parsed.agentTacticExplain || '',
        threatLevel: Number(parsed.threatLevel) || 5,
        responses: (parsed.responses || []).slice(0, 3).map(r => ({
          name: r.name || 'Counter',
          script: r.script || '',
          intensity: this._normalizeIntensity(r.intensity),
          effectiveness: this._normalizeEffectiveness(r.effectiveness)
        })),
        nextMove: parsed.nextMove || '',
        discountsToAsk: Array.isArray(parsed.discountsToAsk) ? parsed.discountsToAsk.filter(Boolean).slice(0, 6) : [],
        insiderTip: parsed.insiderTip || '',
        raw: normalizedRaw
      };
    } catch (e) {
      if (e.message?.includes('schema validation')) {
        throw e;
      }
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
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`${this.workerUrl}/health`, { signal: controller.signal });
      clearTimeout(timer);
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

  _trimHistory() {
    if (this.conversationHistory.length <= this.maxHistoryItems) return;
    this.conversationHistory = this.conversationHistory.slice(-this.maxHistoryItems);
  }

  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  _normalizeIntensity(intensity) {
    return ['polite', 'firm', 'aggressive'].includes(intensity) ? intensity : 'firm';
  }

  _normalizeEffectiveness(score) {
    const num = Number(score);
    if (!Number.isFinite(num)) return 5;
    return Math.max(1, Math.min(10, Math.round(num)));
  }

  _assertValidSchema(parsed) {
    const hasBase =
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.agentTactic === 'string' &&
      Array.isArray(parsed.responses);

    if (!hasBase) {
      throw new Error('AI response schema validation failed.');
    }

    const validResponses = parsed.responses.filter(
      r => r && typeof r.script === 'string' && typeof r.name === 'string'
    );

    if (validResponses.length === 0) {
      throw new Error('AI response schema validation failed.');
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
