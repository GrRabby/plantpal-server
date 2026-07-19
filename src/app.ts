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

  app.use(
    cors({
      origin: process.env.CLIENT_URL || "http://localhost:3000",
      credentials: true,
    })
  );

  if (process.env.NODE_ENV !== "test") {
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

  app.get("/api/health", (_req: Request, res: Response) => {
    res.status(200).json({
      status: "healthy",
      timestamp: new Date().toISOString(),
      aiMockMode: process.env.AI_MOCK_MODE === "true" || !process.env.GROQ_API_KEY,
    });
  });

  app.use("/api/plants", plantRoutes);
  app.use("/api/ai", aiRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
};
