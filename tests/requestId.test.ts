import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { requestId } from '../src/index.js';

describe('requestId middleware', () => {
  it('generates and returns x-request-id header when none is provided', async () => {
    const app = express();
    app.use(requestId());

    app.get('/test', (req, res) => {
      res.json({ id: req.requestId });
    });

    const response = await request(app).get('/test');

    expect(response.status).toBe(200);
    expect(response.headers['x-request-id']).toBeDefined();
    // Validate UUID format
    expect(response.headers['x-request-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
  });

  it('adds req.requestId inside the route matching the response header', async () => {
    const app = express();
    app.use(requestId());

    let capturedId = '';
    app.get('/test', (req, res) => {
      capturedId = req.requestId || '';
      res.json({ id: req.requestId });
    });

    const response = await request(app).get('/test');

    expect(response.status).toBe(200);
    expect(capturedId).toBe(response.headers['x-request-id']);
    expect(response.body.id).toBe(response.headers['x-request-id']);
  });

  it('reuses a valid provided x-request-id from the client', async () => {
    const app = express();
    app.use(requestId());

    app.get('/test', (req, res) => {
      res.json({ id: req.requestId });
    });

    const customId = 'client-generated-trace-id-12345';
    const response = await request(app)
      .get('/test')
      .set('x-request-id', customId);

    expect(response.status).toBe(200);
    expect(response.headers['x-request-id']).toBe(customId);
    expect(response.body.id).toBe(customId);
  });

  it('generates a new UUID if incoming header is empty or only whitespace', async () => {
    const app = express();
    app.use(requestId());

    app.get('/test', (req, res) => {
      res.json({ id: req.requestId });
    });

    const response = await request(app)
      .get('/test')
      .set('x-request-id', '   ');

    expect(response.status).toBe(200);
    expect(response.headers['x-request-id']).toBeDefined();
    expect(response.headers['x-request-id']).not.toBe('   ');
    expect(response.headers['x-request-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
  });

  it('supports a custom header name', async () => {
    const app = express();
    app.use(requestId({ headerName: 'x-trace-id' }));

    app.get('/test', (req, res) => {
      res.json({ id: req.requestId });
    });

    const response = await request(app).get('/test');

    expect(response.status).toBe(200);
    expect(response.headers['x-trace-id']).toBeDefined();
    expect(response.headers['x-request-id']).toBeUndefined();
    expect(response.body.id).toBe(response.headers['x-trace-id']);
  });

  it('supports a custom ID generator', async () => {
    const app = express();
    app.use(requestId({ generator: () => 'fixed-mock-id' }));

    app.get('/test', (req, res) => {
      res.json({ id: req.requestId });
    });

    const response = await request(app).get('/test');

    expect(response.status).toBe(200);
    expect(response.headers['x-request-id']).toBe('fixed-mock-id');
    expect(response.body.id).toBe('fixed-mock-id');
  });
});
