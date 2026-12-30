import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { asyncHandler, ApiError, requestId, errorHandler } from '../src/index.js';

describe('asyncHandler & new ApiError factories', () => {
  it('forwards rejected promises to errorHandler cleanly', async () => {
    const app = express();
    app.use(requestId());

    app.get(
      '/ok',
      asyncHandler(async (_req, res) => {
        await Promise.resolve();
        res.json({ ok: true });
      })
    );

    app.get(
      '/conflict',
      asyncHandler(async () => {
        await Promise.resolve();
        throw ApiError.conflict('Email already registered');
      })
    );

    app.use(errorHandler());

    const ok = await request(app).get('/ok');
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ ok: true });

    const conflict = await request(app).get('/conflict');
    expect(conflict.status).toBe(409);
    expect(conflict.body).toEqual({
      success: false,
      statusCode: 409,
      code: 'CONFLICT',
      message: 'Email already registered',
      requestId: expect.any(String),
    });
  });
});
