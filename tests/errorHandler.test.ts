import { describe, it, expect, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { errorHandler, requestId, ApiError } from '../src/index.js';

describe('errorHandler middleware', () => {
  it('handles ApiError with the intended status code, code, and message', async () => {
    const app = express();
    app.get('/custom-error', () => {
      throw ApiError.badRequest('Custom bad request', { field: 'username' }, 'INVALID_USER');
    });
    app.use(errorHandler());

    const res = await request(app).get('/custom-error');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      statusCode: 400,
      code: 'INVALID_USER',
      message: 'Custom bad request',
      details: { field: 'username' },
    });
  });

  it('converts unhandled generic errors to HTTP 500 INTERNAL_SERVER_ERROR', async () => {
    const app = express();
    app.get('/unhandled', () => {
      throw new Error('Something broke in the database connection');
    });
    app.use(errorHandler());

    const res = await request(app).get('/unhandled');

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
    expect(res.body.statusCode).toBe(500);
    expect(res.body.code).toBe('INTERNAL_SERVER_ERROR');
    expect(res.body.stack).toBeUndefined();
  });

  it('does not expose internal server error details in production mode', async () => {
    process.env['NODE_ENV'] = 'production';

    const app = express();
    app.get('/crash', () => {
      throw new Error('Secret DB connection string credentials exposed');
    });
    app.use(errorHandler());

    const res = await request(app).get('/crash');

    expect(res.status).toBe(500);
    expect(res.body.message).toBe('Internal server error');
    expect(res.body.stack).toBeUndefined();
  });

  it('includes requestId when requestId middleware has run', async () => {
    const app = express();
    app.use(requestId());
    app.get('/error', () => {
      throw ApiError.notFound('Resource missing');
    });
    app.use(errorHandler());

    const res = await request(app).get('/error');

    expect(res.status).toBe(404);
    expect(res.body.requestId).toBeDefined();
    expect(res.body.requestId).toBe(res.headers['x-request-id']);
  });

  it('omits requestId when not present on the request', async () => {
    const app = express();
    // Do not use requestId() middleware
    app.get('/error', () => {
      throw ApiError.forbidden('Access denied');
    });
    app.use(errorHandler());

    const res = await request(app).get('/error');

    expect(res.status).toBe(403);
    expect(res.body.requestId).toBeUndefined();
  });

  it('includes stack only when includeStack is explicitly enabled', async () => {
    const appWithoutStack = express();
    appWithoutStack.get('/err', () => {
      throw new Error('Boom');
    });
    appWithoutStack.use(errorHandler({ includeStack: false }));

    const resWithout = await request(appWithoutStack).get('/err');
    expect(resWithout.body.stack).toBeUndefined();

    const appWithStack = express();
    appWithStack.get('/err', () => {
      throw new Error('Boom');
    });
    appWithStack.use(errorHandler({ includeStack: true }));

    const resWith = await request(appWithStack).get('/err');
    expect(resWith.body.stack).toBeDefined();
    expect(typeof resWith.body.stack).toBe('string');
    expect(resWith.body.stack).toContain('Boom');
  });

  it('invokes custom logger callback if provided in options', async () => {
    const loggerMock = vi.fn();
    const app = express();
    app.get('/log-test', () => {
      throw new Error('Logged error');
    });
    app.use(errorHandler({ logger: loggerMock }));

    await request(app).get('/log-test');

    expect(loggerMock).toHaveBeenCalledTimes(1);
    expect(loggerMock).toHaveBeenCalledWith(expect.any(Error));
  });

  it('delegates to next when headers are already sent', () => {
    const handler = errorHandler();
    const req = {} as express.Request;
    const res = { headersSent: true } as unknown as express.Response;
    const next = vi.fn();
    const testError = new Error('Late streaming error');

    handler(testError, req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(testError);
  });
});
