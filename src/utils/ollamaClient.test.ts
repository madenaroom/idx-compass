import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeBrowserOllamaResult,
  normalizeClientOllamaUrl,
  parseOllamaJsonFromText,
} from './ollamaClient.ts';
import type { OllamaClientJob } from '../types/idx.ts';

test('normalizeClientOllamaUrl accepts loopback, strips pasted /api and /v1 suffixes, and allows HTTPS tunnels', () => {
  assert.deepEqual(normalizeClientOllamaUrl(''), {
    ok: true,
    baseUrl: 'http://localhost:11434',
    isLoopback: true,
  });

  assert.deepEqual(normalizeClientOllamaUrl('localhost:11434/api/chat'), {
    ok: true,
    baseUrl: 'http://localhost:11434',
    isLoopback: true,
  });

  assert.deepEqual(normalizeClientOllamaUrl('http://127.0.0.1:11434/v1/models/'), {
    ok: true,
    baseUrl: 'http://127.0.0.1:11434',
    isLoopback: true,
  });

  assert.deepEqual(normalizeClientOllamaUrl('https://my-agent.trycloudflare.com/api/tags'), {
    ok: true,
    baseUrl: 'https://my-agent.trycloudflare.com',
    isLoopback: false,
  });
});

test('normalizeClientOllamaUrl rejects non-http schemes and embedded credentials', () => {
  assert.equal(normalizeClientOllamaUrl('javascript:alert(1)').ok, false);
  assert.equal(normalizeClientOllamaUrl('file:///etc/passwd').ok, false);
  assert.equal(normalizeClientOllamaUrl('http://user:pass@localhost:11434').ok, false);
});

test('parseOllamaJsonFromText handles plain JSON, markdown fences, and surrounding text', () => {
  assert.deepEqual(parseOllamaJsonFromText('{"stance":"bullish"}'), { stance: 'bullish' });
  assert.deepEqual(parseOllamaJsonFromText('```json\n{"a": 1}\n```'), { a: 1 });
  assert.deepEqual(parseOllamaJsonFromText('Result: {"ok": true} done.'), { ok: true });
  assert.throws(() => parseOllamaJsonFromText(''));
});

test('mergeBrowserOllamaResult preserves authoritative metrics while applying AI tutor notes', () => {
  const job: OllamaClientJob = {
    kind: 'fundamentals',
    systemInstruction: '',
    userPrompt: '',
    schema: {},
  };
  const baseline = {
    ticker: 'BBCA',
    overview: 'Old overview',
    sectorLens: 'Old lens',
    redFlags: ['Old risk'],
    watchlistPoints: ['Old point'],
    metrics: [
      {
        key: 'pe_ratio',
        label: 'P/E Ratio',
        value: '18.50x',
        verified: true,
        asOf: '2026-12-21',
        sourceName: 'TradingView',
        tutorNote: 'Default note',
        assessment: 'moderate',
      },
    ],
    sourceMode: 'quantitative_fallback',
  };
  const merged = mergeBrowserOllamaResult(job, baseline, {
    overview: 'AI overview',
    sectorLens: 'Bank lens',
    tutorNotesByKey: { pe_ratio: 'Custom AI explanation' },
    redFlags: ['High valuation'],
    watchlistPoints: ['NIM trend'],
  });

  assert.equal(merged.sourceMode, 'ai');
  assert.equal(merged.overview, 'AI overview');
  const metrics = merged.metrics as Array<{ value: string; tutorNote: string }>;
  assert.equal(metrics[0].value, '18.50x');
  assert.equal(metrics[0].tutorNote, 'Custom AI explanation');
});

test('mergeBrowserOllamaResult sanitizes inverted and invalid chart zones', () => {
  const job: OllamaClientJob = {
    kind: 'chart_analyst',
    systemInstruction: '',
    userPrompt: '',
    schema: {},
  };
  const baseline = {
    keyZones: { zones: [], note: 'base' },
    trendDirection: { regime: 'sideways' },
    candleReaction: { headline: 'base' },
    summary: { bias: 'neutral' },
    sourceMode: 'quantitative_fallback',
  };
  const merged = mergeBrowserOllamaResult(job, baseline, {
    keyZones: {
      zones: [
        { type: 'support', lowPrice: 6000, highPrice: 5800, label: 'Demand', strength: 'Strong' },
        { type: 'invalid', lowPrice: 100, highPrice: 200, label: 'Bad', strength: 'Weak' },
      ],
      note: 'AI note',
    },
  });

  const kz = merged.keyZones as { zones: Array<{ lowPrice: number; highPrice: number }> };
  assert.equal(kz.zones.length, 1);
  assert.equal(kz.zones[0].lowPrice, 5800);
  assert.equal(kz.zones[0].highPrice, 6000);
  assert.equal(merged.sourceMode, 'ai');
});
