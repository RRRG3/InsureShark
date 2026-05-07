import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const relayPath = new URL('../utils/relay-bus.js', import.meta.url);
const relaySource = await readFile(relayPath, 'utf8');

function loadRelayBus() {
  const context = {};
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(relaySource, context);
  return context.InsureSharkRelayBus;
}

test('background->storage->sidepanel relay flow delivers fresh messages', () => {
  const relay = loadRelayBus();
  const received = [];

  const sidepanelListener = (changes) => {
    const message = relay.readChange(changes, 'agentMessage', 90_000, () => 2_000);
    if (message?.text) received.push(message.text);
  };

  // Background publishes to storage
  const payload = relay.makePayload({ text: 'We can offer $143/month.' }, () => 1_000);
  sidepanelListener({ agentMessage: { newValue: payload } });

  assert.deepEqual(received, ['We can offer $143/month.']);
});

test('relay bus drops stale messages', () => {
  const relay = loadRelayBus();

  const stale = relay.makePayload({ text: 'stale' }, () => 1_000);
  const read = relay.readChange({ agentMessage: { newValue: stale } }, 'agentMessage', 10, () => 2_000);

  assert.equal(read, null);
});
