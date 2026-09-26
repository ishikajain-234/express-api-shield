import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { requireRole, errorHandler, requestId } from '../src/index.js';

describe('requireRole middleware', () => {
  it('throws an error at configuration time if no roles are supplied', () => {
    expect(() => requireRole()).toThrowError(
      'requireRole requires at least one allowed role to be specified.'
    );
  });

  function createAuthApp(mockUser?: { id?: string; role?: string; roles?: string[] }) {
    const app = express();
    app.use(requestId());

    // Mock authentication middleware
    app.use((req, _res, next) => {
      if (mockUser) {
        req.user = mockUser;
      }
      next();
    });

    app.get('/admin', requireRole('admin'), (_req, res) => {
      res.json({ message: 'Welcome Admin' });
    });

    app.get('/content', requireRole('editor', 'admin'), (_req, res) => {
      res.json({ message: 'Welcome Content Creator' });
    });

    app.use(errorHandler());
    return app;
  }

  it('returns HTTP 401 UNAUTHENTICATED when req.user is missing', async () => {
    const app = createAuthApp(undefined); // No authenticated user

    const res = await request(app).get('/admin');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      success: false,
      statusCode: 401,
      code: 'UNAUTHENTICATED',
      message: 'Authentication is required',
      requestId: expect.any(String),
    });
  });

  it('returns HTTP 403 FORBIDDEN when user lacks the required role', async () => {
    const app = createAuthApp({ id: 'user-1', role: 'guest' });

    const res = await request(app).get('/admin');

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      success: false,
      statusCode: 403,
      code: 'FORBIDDEN',
      message: 'You do not have permission to access this resource',
      requestId: expect.any(String),
    });
  });

  it('allows access when req.user.role matches the allowed role', async () => {
    const app = createAuthApp({ id: 'admin-1', role: 'admin' });

    const res = await request(app).get('/admin');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'Welcome Admin' });
  });

  it('allows access when req.user.roles array contains an allowed role', async () => {
    const app = createAuthApp({ id: 'user-2', roles: ['viewer', 'editor', 'contributor'] });

    const res = await request(app).get('/content');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'Welcome Content Creator' });
  });

  it('allows access when any role in multi-role configuration matches user single role', async () => {
    const app = createAuthApp({ id: 'user-3', role: 'editor' });

    const res = await request(app).get('/content');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'Welcome Content Creator' });
  });
});
