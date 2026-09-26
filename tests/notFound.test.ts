import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { notFoundHandler, errorHandler, requestId } from '../src/index.js';

describe('notFoundHandler middleware', () => {
  it('returns HTTP 404 and ROUTE_NOT_FOUND for undefined routes', async () => {
    const app = express();
    app.use(requestId());

    app.get('/existing', (_req, res) => {
      res.json({ ok: true });
    });

    app.use(notFoundHandler);
    app.use(errorHandler());

    const res = await request(app).get('/missing-endpoint');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      statusCode: 404,
      code: 'ROUTE_NOT_FOUND',
      message: 'Route GET /missing-endpoint was not found',
      requestId: expect.any(String),
    });
  });

  it('includes the correct HTTP method in the not found error message', async () => {
    const app = express();
    app.use(notFoundHandler);
    app.use(errorHandler());

    const res = await request(app).post('/api/unknown/resource');

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('ROUTE_NOT_FOUND');
    expect(res.body.message).toBe('Route POST /api/unknown/resource was not found');
  });

  it('works when invoked as a factory function notFoundHandler()', async () => {
    const app = express();
    app.use(notFoundHandler());
    app.use(errorHandler());

    const res = await request(app).delete('/items/99');

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('ROUTE_NOT_FOUND');
    expect(res.body.message).toBe('Route DELETE /items/99 was not found');
  });
});
