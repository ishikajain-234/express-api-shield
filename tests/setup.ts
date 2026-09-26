import { afterEach } from 'vitest';

// Capture the initial process.env to restore between tests
const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
});
