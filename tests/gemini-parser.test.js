import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const geminiPath = new URL('../sidepanel/gemini.js', import.meta.url);
const geminiSource = await readFile(geminiPath, 'utf8');

function loadGeminiClientClass() {
  const context = {
    console,
    setTimeout,
    clearTimeout,
    CustomEvent: class {
      constructor(name, detail) {
        this.name = name;
        this.detail = detail;
      }
    },
    window: {
      dispatchEvent() {}
    }
  };
  context.globalThis = context;

  vm.createContext(context);
  vm.runInContext(`${geminiSource}\n;globalThis.__GeminiClient = GeminiClient;`, context);
  return context.__GeminiClient;
}

test('parseResponse accepts valid JSON schema', () => {
  const GeminiClient = loadGeminiClientClass();
  const client = new GeminiClient();

  const result = client.parseResponse(JSON.stringify({
    agentTactic: 'False Floor Pricing',
    agentTacticExplain: 'Agent anchors with a fake minimum.',
    threatLevel: 7,
    responses: [
      { name: 'Polite Push', script: 'Could you recheck retention offers?', intensity: 'polite', effectiveness: 6 },
      { name: 'Firm Demand', script: 'Please match my competitor today.', intensity: 'firm', effectiveness: 8 }
    ],
    nextMove: 'Ask for a supervisor.',
    discountsToAsk: ['Loyalty', 'Autopay'],
    insiderTip: 'Retention can stack credits.'
  }));

  assert.equal(result.agentTactic, 'False Floor Pricing');
  assert.equal(result.responses.length, 2);
  assert.equal(result.responses[0].intensity, 'polite');
});

test('parseResponse rejects malformed JSON schema', () => {
  const GeminiClient = loadGeminiClientClass();
  const client = new GeminiClient();

  assert.throws(
    () => client.parseResponse(JSON.stringify({ foo: 'bar' })),
    /schema validation failed/i
  );
});

test('parseResponse falls back for non-JSON payloads', () => {
  const GeminiClient = loadGeminiClientClass();
  const client = new GeminiClient();

  const result = client.parseResponse('Use retention, then supervisor escalation.');

  assert.equal(result.agentTactic, 'AI Analysis');
  assert.equal(result.responses[0].name, 'AI Suggestion');
});
