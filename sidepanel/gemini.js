// ===== INSURESHARK — GEMINI AI CLIENT (via Cloudflare Worker Proxy) =====
// All requests go through YOUR backend — API key never exposed to users.

class GeminiClient {
  constructor() {
    // ⬇️ REPLACE THIS with your deployed Cloudflare Worker URL
    this.workerUrl = 'https://insureshark-api.YOUR-SUBDOMAIN.workers.dev';
    this.conversationHistory = [];
    this.systemPrompt = '';
    this.isReady = false;
  }

  // Initialize with customer profile (no API key needed!)
  init(customerProfile) {
    this.systemPrompt = buildSystemPrompt(customerProfile);
    this.conversationHistory = [];
    this.isReady = true;
    return true;
  }

  // Analyze an agent's message and generate counter-strategies
  async analyze(agentMessage, negotiationPhase) {
    if (!this.isReady) {
      throw new Error('AI not initialized. Start a negotiation first.');
    }

    const phaseContext = `[Current negotiation phase: ${negotiationPhase || 'opening'}]`;
    const userMsg = `The insurance agent just said: "${agentMessage}"\n\n${phaseContext}\n\nAnalyze their tactic and give me counter-responses.`;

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

      return this.parseResponse(response);
    } catch (err) {
      console.error('AI analysis error:', err);
      throw err;
    }
  }

  // Generate an opening strategy
  async generateOpening(customerProfile) {
    if (!this.isReady) return null;

    const msg = `Based on my profile, generate 3 powerful opening statements I should use when I call ${customerProfile.company} to negotiate my ${customerProfile.insuranceType} insurance rate. 
My current rate is $${customerProfile.currentPremium}/month, I want $${customerProfile.targetRate}/month, and ${customerProfile.competitorName || customerProfile.competitor} quoted me $${customerProfile.competitorRate}/month.
I've been a customer for ${customerProfile.yearsCustomer || customerProfile.yearsAsCustomer} years with ${customerProfile.claimsCount} claims.

Respond in the JSON format specified.`;

    this.conversationHistory.push({
      role: 'user',
      parts: [{ text: msg }]
    });

    try {
      const response = await this.callWorker(this.conversationHistory);
      this.conversationHistory.push({
        role: 'model',
        parts: [{ text: response }]
      });
      return this.parseResponse(response);
    } catch (err) {
      console.error('AI opening error:', err);
      return null;
    }
  }

  // Call the Cloudflare Worker proxy (NOT Gemini directly)
  async callWorker(history) {
    const body = {
      systemPrompt: this.systemPrompt,
      contents: history,
      generationConfig: {
        temperature: 0.8,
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
      if (res.status === 429) {
        throw new Error('Too many requests. Wait a moment and try again.');
      }
      throw new Error(errorData.error || `Server error: ${res.status}`);
    }

    const data = await res.json();

    if (!data.result) {
      throw new Error('Empty response from AI.');
    }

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
        raw: raw
      };
    } catch (e) {
      console.warn('Failed to parse AI JSON, using raw:', e);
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
        raw: raw
      };
    }
  }

  // Clear conversation history (for new call)
  reset() {
    this.conversationHistory = [];
  }

  // Check if worker is reachable
  async healthCheck() {
    try {
      const res = await fetch(`${this.workerUrl}/health`);
      const data = await res.json();
      return data.status === 'ok';
    } catch {
      return false;
    }
  }
}

// Global instance
const gemini = new GeminiClient();
