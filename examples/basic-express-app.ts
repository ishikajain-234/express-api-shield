import express from 'express';
import { z } from 'zod';
import {
  requestId,
  validate,
  requireRole,
  notFoundHandler,
  errorHandler,
  ApiError,
} from '../src/index.js'; // When installed from npm: import { ... } from '@your-team-name/express-api-shield'

const app = express();
const PORT = process.env['PORT'] ?? 3000;

// 1. Standard body parser
app.use(express.json());

// 2. Request ID generation and propagation middleware
app.use(requestId());

// 3. Demo authentication middleware (for demonstration only)
// Reads the 'x-demo-role' header to simulate an authenticated user session
app.use((req, _res, next) => {
  const demoRole = req.header('x-demo-role');
  if (demoRole) {
    req.user = {
      id: 'demo-user-123',
      role: demoRole,
    };
  }
  next();
});

// 4. Public health check route
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    requestId: req.requestId,
    timestamp: new Date().toISOString(),
  });
});

// 5. User creation route with Zod schema validation
const createUserSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please provide a valid email address'),
  role: z.enum(['admin', 'member', 'guest']).default('member'),
});

app.post('/users', validate(createUserSchema), (req, res) => {
  res.status(201).json({
    message: 'User registered successfully',
    requestId: req.requestId,
    user: req.body,
  });
});

// 6. Protected admin endpoint requiring 'admin' role
app.get('/admin', requireRole('admin'), (req, res) => {
  res.json({
    message: 'Welcome to the administrative portal',
    requestId: req.requestId,
    user: req.user,
  });
});

// 7. Route demonstrating custom ApiError throwing
app.get('/simulate-error', () => {
  throw ApiError.badRequest('This is a simulated operational error', {
    hint: 'Please check your request payload or parameters',
  });
});

// 8. 404 Not Found route handler
app.use(notFoundHandler);

// 9. Global error handler middleware
app.use(
  errorHandler({
    includeStack: process.env['NODE_ENV'] !== 'production',
  })
);

// Start server if executed directly
if (process.env['NODE_ENV'] !== 'test') {
  app.listen(PORT, () => {
    console.log(`🛡️  API Shield Server active at http://localhost:${PORT}`);
    console.log(`\nExample commands to test:`);
    console.log(`  curl -i http://localhost:${PORT}/health`);
    console.log(
      `  curl -i -X POST http://localhost:${PORT}/users -H "Content-Type: application/json" -d '{"name":"A","email":"invalid"}'`
    );
    console.log(`  curl -i http://localhost:${PORT}/admin`);
    console.log(`  curl -i http://localhost:${PORT}/admin -H "x-demo-role: admin"`);
    console.log(`  curl -i http://localhost:${PORT}/non-existent-route`);
  });
}

export default app;
