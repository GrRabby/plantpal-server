import { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/ApiError";

export const notFound = (req: Request, _res: Response, next: NextFunction) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
) => {
  let error = err;

  if (!(error instanceof ApiError)) {
    const statusCode =
      (error as { statusCode?: number; status?: number })?.statusCode ||
      (error as { status?: number })?.status ||
      500;
    const message = (error as { message?: string })?.message || "Internal Server Error";
    error = new ApiError(statusCode, message, [], (error as Error)?.stack);
  }

  const apiError = error as ApiError;

  if (process.env.NODE_ENV === "development") {
    console.error(apiError);
  }

  return res.status(apiError.statusCode).json({
    success: false,
    message: apiError.message,
    errors: apiError.errors,
    ...(process.env.NODE_ENV === "development" ? { stack: apiError.stack } : {}),
  });
};
