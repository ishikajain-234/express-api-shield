import { describe, it, expect } from 'vitest';
import { ApiError } from '../src/index.js';

describe('ApiError class', () => {
  it('instantiates with custom values', () => {
    const error = new ApiError(418, 'TEAPOT', 'I am a teapot', { coffee: 'none' }, true);

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.name).toBe('ApiError');
    expect(error.statusCode).toBe(418);
    expect(error.code).toBe('TEAPOT');
    expect(error.message).toBe('I am a teapot');
    expect(error.details).toEqual({ coffee: 'none' });
    expect(error.isOperational).toBe(true);
    expect(error.stack).toBeDefined();
  });

  it('uses default values when optional parameters are omitted', () => {
    const error = new ApiError();

    expect(error.statusCode).toBe(500);
    expect(error.code).toBe('INTERNAL_SERVER_ERROR');
    expect(error.message).toBe('An unexpected error occurred');
    expect(error.details).toBeUndefined();
    expect(error.isOperational).toBe(true);
  });

  it('ApiError.badRequest creates 400 error', () => {
    const err = ApiError.badRequest('Invalid input', [{ path: 'name', message: 'Required' }]);
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe('BAD_REQUEST');
    expect(err.message).toBe('Invalid input');
    expect(err.details).toEqual([{ path: 'name', message: 'Required' }]);
    expect(err.isOperational).toBe(true);
  });

  it('ApiError.unauthorized creates 401 error', () => {
    const err = ApiError.unauthorized('Token expired');
    expect(err.statusCode).toBe(401);
    expect(err.code).toBe('UNAUTHORIZED');
    expect(err.message).toBe('Token expired');
    expect(err.isOperational).toBe(true);
  });

  it('ApiError.forbidden creates 403 error', () => {
    const err = ApiError.forbidden('Access forbidden');
    expect(err.statusCode).toBe(403);
    expect(err.code).toBe('FORBIDDEN');
    expect(err.message).toBe('Access forbidden');
    expect(err.isOperational).toBe(true);
  });

  it('ApiError.notFound creates 404 error', () => {
    const err = ApiError.notFound('Item not found');
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe('NOT_FOUND');
    expect(err.message).toBe('Item not found');
    expect(err.isOperational).toBe(true);
  });

  it('ApiError.internal creates 500 error with isOperational = false', () => {
    const err = ApiError.internal('Database connection lost');
    expect(err.statusCode).toBe(500);
    expect(err.code).toBe('INTERNAL_SERVER_ERROR');
    expect(err.message).toBe('Database connection lost');
    expect(err.isOperational).toBe(false);
  });
});
