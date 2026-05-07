import test from 'node:test';
import assert from 'node:assert/strict';

import { DealEvaluator } from '../engine/deal-evaluator.js';

test('returns UNKNOWN when current premium is missing', () => {
  const evaluator = new DealEvaluator({});
  const result = evaluator.evaluate(120);

  assert.equal(result.verdict, 'UNKNOWN');
  assert.equal(result.score, 50);
});

test('scores a strong offer as ACCEPT', () => {
  const evaluator = new DealEvaluator({
    currentPremium: 100,
    targetRate: 75,
    competitorRate: 82
  });

  const result = evaluator.evaluate(70);

  assert.equal(result.verdict, 'ACCEPT');
  assert.ok(result.score >= 80);
  assert.ok(result.financials.monthlySavings > 0);
});

test('scores a poor offer as REJECT', () => {
  const evaluator = new DealEvaluator({
    currentPremium: 100,
    targetRate: 75,
    competitorRate: 80
  });

  const result = evaluator.evaluate(110);

  assert.equal(result.verdict, 'REJECT');
  assert.ok(result.score < 35);
});

test('score trend improves with better follow-up offers', () => {
  const evaluator = new DealEvaluator({
    currentPremium: 200,
    targetRate: 140,
    competitorRate: 150
  });

  const first = evaluator.evaluate(175);
  const second = evaluator.evaluate(160);

  assert.ok(second.score > first.score);
  assert.equal(evaluator.getTrend(), 'improving');
});
