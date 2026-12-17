import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config.js';
import { closePool } from './db/index.js';
import { seedAdminUser } from './db/seedAdmin.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import historyRoutes from './routes/history.routes.js';
import scanRoutes from './routes/scan.routes.js';
import { scanStore } from './store/scanStore.js';

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || config.clientUrls.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS origin not allowed'));
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Scan-Token'],
  })
);
app.use(express.json({ limit: '600kb' }));

// Log HTTP metadata & duration only; never log request bodies, query strings, or secret payloads
if (!process.env.VITEST) {
  app.use(morgan('dev'));
}

app.use((req, res, next) => {
  const startedNs = process.hrtime.bigint();
  res.on('finish', () => {
    if (process.env.VITEST) return;
    const elapsedMs = Number(process.hrtime.bigint() - startedNs) / 1e6;
    const safePath = String(req.originalUrl || req.url || '').split('?')[0];
    if (elapsedMs >= 400 || safePath.startsWith('/api/scan') || safePath.startsWith('/api/history')) {
      const tag = elapsedMs >= 500 ? '[Perf:SLOW]' : '[Perf]';
      console.log(`${tag} ${req.method} ${safePath} ${res.statusCode} ${elapsedMs.toFixed(1)}ms`);
    }
  });
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', historyRoutes);
app.use('/api', scanRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

let server;

if (!process.env.VITEST) {
  seedAdminUser().catch(() => {});

  server = app.listen(config.port, () => {
    console.log(`LeakLens API server listening on http://localhost:${config.port}`);
  });

  const shutdown = (signal) => {
    console.log(`\nReceived ${signal}. Shutting down LeakLens server gracefully...`);
    scanStore.destroy();
    closePool().catch(() => {});
    if (server) {
      server.close(() => {
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 5000).unref();
    } else {
      process.exit(0);
    }
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

export { app };
