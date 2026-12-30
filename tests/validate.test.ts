import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { validate, errorHandler, requestId } from '../src/index.js';

describe('validate middleware', () => {
  const createUserSchema = z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Invalid email address'),
    age: z.number().int().positive().optional(),
  });

  function createTestApp() {
    const app = express();
    app.use(requestId());
    app.use(express.json());

    // Body validation route (default)
    app.post('/users', validate(createUserSchema), (req, res) => {
      res.status(201).json({ user: req.body });
    });

    // Query validation route
    const querySchema = z.object({
      page: z.coerce.number().int().min(1).default(1),
      search: z.string().min(1),
    });
    app.get('/search', validate(querySchema, 'query'), (req, res) => {
      res.json({ query: req.query });
    });

    // Params validation route
    const paramsSchema = z.object({
      id: z.string().uuid('ID must be a valid UUID'),
    });
    app.get('/users/:id', validate(paramsSchema, 'params'), (req, res) => {
      res.json({ params: req.params });
    });

    // Transformation / sanitation schema route
    const transformSchema = z.object({
      tag: z.string().transform((val) => val.trim().toLowerCase()),
      count: z.coerce.number(),
    });
    app.post('/transform', validate(transformSchema, 'body'), (req, res) => {
      res.json({ data: req.body });
    });

    app.use(errorHandler());
    return app;
  }

  it('accepts valid body data and responds with 201', async () => {
    const app = createTestApp();
    const payload = {
      name: 'Alice Cooper',
      email: 'alice@example.com',
      age: 30,
    };

    const res = await request(app).post('/users').send(payload);

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual(payload);
  });

  it('rejects invalid body data with HTTP 400 and clear error structure', async () => {
    const app = createTestApp();
    const invalidPayload = {
      name: 'A', // too short
      email: 'not-an-email',
    };

    const res = await request(app).post('/users').send(invalidPayload);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      requestId: expect.any(String),
      errors: [
        {
          path: 'name',
          message: 'Name must be at least 2 characters',
        },
        {
          path: 'email',
          message: 'Invalid email address',
        },
      ],
    });
  });

  it('supports query validation with coercion and defaults', async () => {
    const app = createTestApp();

    // Valid query
    const validRes = await request(app).get('/search?search=express&page=3');
    expect(validRes.status).toBe(200);
    expect(validRes.body.query).toEqual({ search: 'express', page: 3 });

    // Invalid query (missing required search parameter)
    const invalidRes = await request(app).get('/search');
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.code).toBe('VALIDATION_ERROR');
    expect(invalidRes.body.errors[0]?.path).toBe('search');
  });

  it('supports path parameter validation', async () => {
    const app = createTestApp();
    const validUuid = '123e4567-e89b-12d3-a456-426614174000';

    const validRes = await request(app).get(`/users/${validUuid}`);
    expect(validRes.status).toBe(200);
    expect(validRes.body.params.id).toBe(validUuid);

    const invalidRes = await request(app).get('/users/not-a-uuid');
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.code).toBe('VALIDATION_ERROR');
    expect(invalidRes.body.errors).toEqual([
      {
        path: 'id',
        message: 'ID must be a valid UUID',
      },
    ]);
  });

  it('uses sanitized and transformed output from Zod on req[source]', async () => {
    const app = createTestApp();

    const res = await request(app)
      .post('/transform')
      .send({ tag: '  TypeScript  ', count: '42' });

    expect(res.status).toBe(200);
    // count converted to number, tag trimmed and lowercased
    expect(res.body.data).toEqual({
      tag: 'typescript',
      count: 42,
    });
  });

  it('validates params, query, and body together in multi-source mode', async () => {
    const app = express();
    app.use(requestId());
    app.use(express.json());

    app.patch(
      '/orgs/:orgId/users',
      validate({
        params: z.object({ orgId: z.string().uuid('orgId must be a UUID') }),
        query: z.object({ notify: z.coerce.boolean().default(false) }),
        body: z.object({ email: z.string().email('Invalid email') }),
      }),
      (req, res) => {
        res.json({ params: req.params, query: req.query, body: req.body });
      }
    );
    app.use(errorHandler());

    const ok = await request(app)
      .patch('/orgs/123e4567-e89b-12d3-a456-426614174000/users?notify=true')
      .send({ email: 'dev@example.com' });
    expect(ok.status).toBe(200);
    expect(ok.body.query).toEqual({ notify: true });
    expect(ok.body.body).toEqual({ email: 'dev@example.com' });

    // Aggregated errors across multiple sources are prefixed with source name
    const bad = await request(app)
      .patch('/orgs/bad-uuid/users')
      .send({ email: 'nope' });
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe('VALIDATION_ERROR');
    expect(bad.body.errors).toEqual([
      { path: 'params.orgId', message: 'orgId must be a UUID' },
      { path: 'body.email', message: 'Invalid email' },
    ]);
  });

  it('supports Zod v4 style path segments ({ key: PropertyKey })', async () => {
    const zodV4LikeSchema = {
      async safeParseAsync() {
        return {
          success: false as const,
          error: {
            issues: [
              { path: [{ key: 'user' }, { key: 'email' }], message: 'Invalid email address' },
            ],
          },
        };
      },
    };

    const app = express();
    app.use(express.json());
    app.post('/v4', validate(zodV4LikeSchema, 'body'), (_req, res) => {
      res.json({ ok: true });
    });
    app.use(errorHandler());

    const res = await request(app).post('/v4').send({});
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([
      { path: 'user.email', message: 'Invalid email address' },
    ]);
  });
});
