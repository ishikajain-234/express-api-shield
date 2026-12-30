import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { rateLimit, requestId, errorHandler } from '../src/index.js';

describe('rateLimit middleware', () => {
  it('allows requests under limit and returns HTTP 429 once exceeded', async () => {
    const app = express();
    app.use(requestId());
    app.use(rateLimit({ windowMs: 1000, max: 2 }));
    app.get('/ping', (_req, res) => res.json({ ok: true }));
    app.use(errorHandler());

    const r1 = await request(app).get('/ping');
    expect(r1.status).toBe(200);
    expect(r1.headers['ratelimit-limit']).toBe('2');
    expect(r1.headers['ratelimit-remaining']).toBe('1');

    const r2 = await request(app).get('/ping');
    expect(r2.status).toBe(200);
    expect(r2.headers['ratelimit-remaining']).toBe('0');

    const r3 = await request(app).get('/ping');
    expect(r3.status).toBe(429);
    expect(r3.headers['retry-after']).toBeDefined();
    expect(r3.body.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(r3.body.statusCode).toBe(429);
    expect(r3.body.requestId).toBeDefined();
  });

  it('supports skip predicate and custom keyGenerator', async () => {
    const app = express();
    app.use(
      rateLimit({
        windowMs: 1000,
        max: 1,
        skip: (req) => req.path === '/health',
        keyGenerator: (req) => String(req.headers['x-api-key'] ?? 'anon'),
      })
    );
    app.get('/health', (_req, res) => res.json({ status: 'ok' }));
    app.get('/data', (_req, res) => res.json({ data: 1 }));
    app.use(errorHandler());

    // Health route is always skipped
    expect((await request(app).get('/health')).status).toBe(200);
    expect((await request(app).get('/health')).status).toBe(200);

    // Separate API keys have separate buckets
    expect((await request(app).get('/data').set('x-api-key', 'key-a')).status).toBe(200);
    expect((await request(app).get('/data').set('x-api-key', 'key-b')).status).toBe(200);
    expect((await request(app).get('/data').set('x-api-key', 'key-a')).status).toBe(429);
  });

  it('resets counters after windowMs elapses', async () => {
    const app = express();
    app.use(rateLimit({ windowMs: 80, max: 1 }));
    app.get('/reset', (_req, res) => res.json({ ok: true }));
    app.use(errorHandler());

    expect((await request(app).get('/reset')).status).toBe(200);
    expect((await request(app).get('/reset')).status).toBe(429);

    await new Promise((resolve) => setTimeout(resolve, 100));
    expect((await request(app).get('/reset')).status).toBe(200);
  });
});
