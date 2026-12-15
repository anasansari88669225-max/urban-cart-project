import express, { type Express } from 'express';
import * as helmetModule from 'helmet';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { apiRouter } from './routes/index.js';
import { demoAuthRouter } from './routes/demoAuth.js';
import { apiLimiter } from './middleware/rateLimiters.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { query } from './db/pool.js';

const serverDir = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(serverDir, '../../client/dist');
// Helmet ships its callable middleware as the package default export. Binding
// it through the namespace keeps the call typed under every module-resolution
// flavor a deploy pipeline may use (ESM default, CJS interop default).
const helmet = helmetModule.default;

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Secure headers. The API only ever returns JSON; the SPA is served with an
  // explicit, tight CSP.
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'", 'https://*.supabase.co', 'wss://*.supabase.co'],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );

  // CORS: allow configured origins; same-origin requests (SPA → its own API)
  // are always allowed. Cross-origin requests outside the allowlist get no
  // CORS headers, so browsers block them.
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const sameOrigin =
      typeof origin === 'string' &&
      (() => {
        try {
          return new URL(origin).host === req.headers.host;
        } catch {
          return false;
        }
      })();
    const allowed = !origin || sameOrigin || config.allowedOrigins.includes(origin);
    cors({ origin: allowed, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] })(
      req,
      res,
      next,
    );
  });

  app.use(express.json({ limit: '256kb' }));

  // Small request log (no bodies — they can contain personal data).
  if (!config.isProd || process.env.LOG_REQUESTS === 'true') {
    app.use((req, _res, next) => {
      if (req.path.startsWith('/api')) {
        console.log(`[api] ${req.method} ${req.originalUrl}`);
      }
      next();
    });
  }

  app.get('/api/health', async (_req, res) => {
    let dbOk = false;
    try {
      await query('SELECT 1');
      dbOk = true;
    } catch {
      dbOk = false;
    }
    res.status(dbOk ? 200 : 503).json({
      success: dbOk,
      data: {
        status: dbOk ? 'ok' : 'degraded',
        database: dbOk ? 'connected' : 'unreachable',
        ai: { enabled: config.geminiEnabled, model: config.geminiEnabled ? config.GEMINI_MODEL : null },
        time: new Date().toISOString(),
      },
    });
  });

  app.use('/api', apiLimiter, apiRouter);

  // Preview deployments (DEMO_AUTH=true) serve a GoTrue-compatible auth API on
  // the same origin so the untouched client can sign up / sign in locally.
  if (config.demoAuth) {
    app.use('/auth/v1', demoAuthRouter);
    console.log('[demo-auth] Preview auth enabled on /auth/v1 (local accounts only).');
  }

  // In production the same Express process serves the built SPA.
  if (fs.existsSync(clientDist)) {
    app.use(
      express.static(clientDist, {
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.startsWith(path.join(clientDist, 'images'))) {
            res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
          }
        },
      }),
    );
    // SPA history fallback for anything that is not /api. dotfiles:'allow'
    // keeps deep links working even when the client build is served from a
    // hidden (dot) directory.
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'), { dotfiles: 'allow' });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

// Vercel detects this default export and runs the app as a serverless function.
// The local dev entry point (src/index.ts) calls createApp() + app.listen()
// and is unaffected by this export.
export default createApp();
