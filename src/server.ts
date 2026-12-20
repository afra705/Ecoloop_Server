import { toNodeHandler } from 'better-auth/node';
import cors from 'cors';
import express from 'express';
import { getAuth, initAuth } from './config/auth.js';
import { closeDB, connectDB } from './config/db.js';
import { env } from './config/env.js';
import { errorHandler } from './middlewares/error.middleware.js';
import { notFoundHandler } from './middlewares/not-found.middleware.js';
import { stripeWebhookHandler } from './modules/payments/payment.controller.js';
import apiRoutes from './routes/index.js';

const app = express();
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Smart Garbage Management API is running!",
  });
});
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// Mount Better Auth before body parsers (required by Better Auth).
app.all('/api/auth/*splat', (req, res) => {
  void toNodeHandler(getAuth())(req, res);
});

// Stripe webhook requires the raw unparsed request Buffer to verify Stripe-Signature.
app.post(
  '/api/v1/payments/webhook',
  express.raw({ type: 'application/json' }),
  stripeWebhookHandler
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api/v1', apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

const startServer = async (): Promise<void> => {
  try {
    await connectDB();
    initAuth();

    const server = app.listen(env.PORT, () => {
      console.log(
        `EcoLoop API server running on http://localhost:${env.PORT} (${env.NODE_ENV})`
      );
    });

    const shutdown = async (signal: string): Promise<void> => {
      console.log(`Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await closeDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => void shutdown('SIGINT'));
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
  } catch (error) {
    console.error('Failed to start EcoLoop API server:', error);
    process.exit(1);
  }
};

void startServer();
