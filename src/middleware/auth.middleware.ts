import { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth";
import { ApiError } from "../utils/ApiError";
import { asyncHandler } from "../utils/asyncHandler";

/**
 * Populates req.user / req.session if the request carries a valid
 * session cookie OR an `Authorization: Bearer <jwt>` header
 * (the bearer() plugin lets getSession() accept either).
 * Does NOT reject unauthenticated requests — use requireAuth for that.
 */
export const attachSession = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (session) {
    req.user = session.user;
    req.session = session.session;
  }

  next();
});

/**
 * Rejects the request with 401 if there is no authenticated user.
 */
export const requireAuth = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session) {
    throw new ApiError(401, "You must be logged in to perform this action");
  }

  req.user = session.user;
  req.session = session.session;
  next();
});

/**
 * Use after requireAuth on routes that operate on a specific resource
 * owned by a user (e.g. update/delete a plant listing).
 * `getOwnerId` extracts the owning user's id from whatever was loaded
 * onto req (commonly req.plant, attached by a prior loader).
 */
export const requireOwnership =
  (getOwnerId: (req: Request) => string | undefined) =>
  (req: Request, _res: Response, next: NextFunction) => {
    const ownerId = getOwnerId(req);
    if (!req.user || !ownerId || ownerId !== req.user.id) {
      throw new ApiError(403, "You do not have permission to modify this resource");
    }
    next();
  };
