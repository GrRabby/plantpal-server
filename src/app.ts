import cookieParser from "cookie-parser";
import cors from "cors";
import express, { Express, Request, Response } from "express";
import morgan from "morgan";
import { toNodeHandler } from "better-auth/node";

import { auth } from "./lib/auth";
import { errorHandler, notFound } from "./middleware/error.middleware";
import aiRoutes from "./routes/ai.routes";
import plantRoutes from "./routes/plant.routes";

export const createApp = (): Express => {
  const app = express();

  // Render (and most PaaS hosts) terminate TLS at a reverse proxy and
  // forward plain HTTP internally. Without this, Express sees the request
  // as "http", which can cause Secure-flagged cookies (required for the
  // cross-domain OAuth state cookie — see lib/auth.ts) to behave
  // incorrectly. This must be safe here since Render's proxy sets
  // X-Forwarded-* headers on every request reaching this process.
  app.set("trust proxy", 1);

  // Support a comma-separated list of allowed origins so you can whitelist
  // both the Vercel production URL and preview URLs without redeploying.
  // Example: CLIENT_URL=https://plantpal.vercel.app,http://localhost:3000
  const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
    .split(",")
    .map((o) => o.trim());

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (e.g., server-to-server, curl)
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`CORS: origin ${origin} not allowed`));
        }
      },
      credentials: true,
    })
  );

  if (process.env.NODE_ENV !== "production") {
    app.use(morgan("dev"));
  }

  // IMPORTANT: better-auth's handler must be mounted BEFORE express.json().
  // It needs the raw request stream to parse the body itself.
  app.all("/api/auth/*", toNodeHandler(auth));

  // Body/cookie parsers for everything else
  app.use(express.json({ limit: "10mb" })); // generous limit: base64 images for AI identify
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  app.get("/", (_req: Request, res: Response) => {
    res.status(200).json({ status: "ok", service: "plantpal-server" });
  });


  app.use("/api/plants", plantRoutes);
  app.use("/api/ai", aiRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
};
