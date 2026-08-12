import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import { ZodError } from 'zod';

import { env } from './config/env.js';
import { sanitizeRequest } from './middleware/sanitize.js';
import authRouter from './routes/authRoutes.js';
import userRouter from './routes/userRoutes.js';
import conversationRouter from './routes/conversationRoutes.js';

export default function createApp() {
  const app = express();

  // ---- 1. app settings ----
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // ---- 2. observability (first, so every request is logged) ----
  app.use(pinoHttp({
    redact: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      'req.body.password',
    ],
  }));

  // ---- 3. security headers + origin policy ----
  app.use(helmet());
  app.use(cors({
    origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
    credentials: true,
  }));

  // ---- 4. body parsing ----
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // ---- 5. input sanitisation (must run after parsing) ----
  app.use(sanitizeRequest);

  // ---- 6. routes ----
  app.get('/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRouter);
  app.use('/api/users', userRouter);
  app.use('/api/conversations', conversationRouter);

  // ---- 7. fallbacks ----
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Not found' });
}

function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      issues: err.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      })),
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Malformed id' });
  }

  if (err.code === 11000) {
    return res.status(409).json({ error: 'Already exists' });
  }

  const status = err.status ?? 500;

  if (status >= 500) {
    req.log?.error({ err }, 'unhandled error');
    return res.status(500).json({ error: 'Internal server error' });
  }

  req.log?.warn({ err: err.message }, 'client error');
  res.status(status).json({ error: err.message });
}