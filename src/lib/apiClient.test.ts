import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { postJson, expectFields } from './apiClient';

const opts = { fallbackMessage: 'Analysis failed.' };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('postJson', () => {
  it('returns parsed JSON on success and passes an abort signal', async () => {
    let sawSignal = false;
    const out = await postJson<{ ok: boolean }>('/api/x', { body: '{}' }, {
      ...opts,
      fetchFn: async (_url, init) => {
        sawSignal = init?.signal instanceof AbortSignal;
        return json({ ok: true });
      },
    });
    assert.equal(out.ok, true);
    assert.equal(sawSignal, true);
  });

  it('surfaces the server error message on JSON errors', async () => {
    await assert.rejects(
      postJson('/api/x', { body: '{}' }, { ...opts, fetchFn: async () => json({ error: 'Nope.' }, 400) }),
      /Nope\./
    );
  });

  it('turns a non-JSON 502 page into plain language, not a SyntaxError', async () => {
    await assert.rejects(
      postJson('/api/x', { body: '{}' }, {
        ...opts,
        fetchFn: async () => new Response('<html>502 Bad Gateway</html>', { status: 502 }),
      }),
      (err: Error) => /server had a problem/.test(err.message) && !/Unexpected token/.test(err.message)
    );
  });

  it('maps 429/413 to actionable messages', async () => {
    await assert.rejects(
      postJson('/api/x', { body: '{}' }, { ...opts, fetchFn: async () => new Response('', { status: 429 }) }),
      /Too many requests/
    );
    await assert.rejects(
      postJson('/api/x', { body: '{}' }, { ...opts, fetchFn: async () => new Response('', { status: 413 }) }),
      /too large/
    );
  });

  it('rejects a non-JSON 200 instead of casting it', async () => {
    await assert.rejects(
      postJson('/api/x', { body: '{}' }, {
        ...opts,
        fetchFn: async () => new Response('<html>ok</html>', { status: 200 }),
      }),
      /unreadable response/
    );
  });

  it('times out a hung request with a retryable message', async () => {
    await assert.rejects(
      postJson('/api/x', { body: '{}' }, {
        ...opts,
        timeoutMs: 20,
        fetchFn: (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              const e = new Error('aborted');
              e.name = 'AbortError';
              reject(e);
            });
          }),
      }),
      /took too long/
    );
  });

  it('maps network failure to a connection message', async () => {
    await assert.rejects(
      postJson('/api/x', { body: '{}' }, {
        ...opts,
        fetchFn: async () => {
          throw new TypeError('Failed to fetch');
        },
      }),
      /Could not reach the server/
    );
  });
});

describe('expectFields', () => {
  it('passes a well-shaped payload through', () => {
    const p = { summary: 's', strengths: [], totalWords: 3 };
    assert.equal(
      expectFields(p, { strings: ['summary'], arrays: ['strengths'], numbers: ['totalWords'] }, 'Failed.'),
      p
    );
  });

  it('rejects missing/wrong-typed rendered fields', () => {
    assert.throws(
      () => expectFields({ summary: 's' }, { arrays: ['strengths'] }, 'Failed.'),
      /incomplete/
    );
    assert.throws(
      () => expectFields({ totalWords: NaN }, { numbers: ['totalWords'] }, 'Failed.'),
      /incomplete/
    );
  });
});
