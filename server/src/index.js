import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import scanRoutes from './routes/scan.routes.js';
import { scanStore } from './store/scanStore.js';

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin: config.clientUrl,
    methods: ['GET', 'POST'],
  })
);
app.use(express.json({ limit: '600kb' }));

// Log HTTP metadata only; never log request bodies or secret payloads
if (!process.env.VITEST) {
  app.use(morgan('dev'));
}

app.use('/api', scanRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

let server;

if (!process.env.VITEST) {
  server = app.listen(config.port, () => {
    console.log(`LeakLens API server listening on http://localhost:${config.port}`);
  });

  const shutdown = (signal) => {
    console.log(`\nReceived ${signal}. Shutting down LeakLens server gracefully...`);
    scanStore.destroy();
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
