import { Request, Response } from "express";
import { Identification } from "../models/Identification";
import { generateCareGuide, identifyPlantFromImage } from "../services/groq.service";
import { ApiError } from "../utils/ApiError";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

// POST /api/ai/care-guide
// AI Content Generator feature — used on the Add Plant page.
export const generateCareGuideHandler = asyncHandler(async (req: Request, res: Response) => {
  const { title, category, careDifficulty, lightRequirement, length } = req.body;

  if (!title || !category || !careDifficulty) {
    throw new ApiError(400, "title, category and careDifficulty are required");
  }

  const guide = await generateCareGuide({
    title,
    category,
    careDifficulty,
    lightRequirement,
    length: length === "short" ? "short" : "detailed",
  });

  return res.status(200).json(new ApiResponse(200, { careGuide: guide }, "Care guide generated"));
});

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB

// POST /api/ai/identify
// AI Image Understanding feature — the plant identifier.
export const identifyPlantHandler = asyncHandler(async (req: Request, res: Response) => {
  const { imageBase64, mediaType } = req.body as {
    imageBase64?: string;
    mediaType?: "image/jpeg" | "image/png" | "image/webp";
  };

  if (!imageBase64 || !mediaType) {
    throw new ApiError(400, "imageBase64 and mediaType are required");
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(mediaType)) {
    throw new ApiError(400, "Unsupported image type. Use jpeg, png, or webp");
  }

  const approxBytes = (imageBase64.length * 3) / 4;
  if (approxBytes > MAX_IMAGE_BYTES) {
    throw new ApiError(413, "Image is too large. Max size is 5MB");
  }

  const result = await identifyPlantFromImage(imageBase64, mediaType);

  // NOTE: raw image bytes are not persisted here to keep the DB light.
  // If you want to show the uploaded photo in history, upload it to
  // Cloudinary/S3 first and store that URL instead.
  const record = await Identification.create({
    userId: req.user!.id,
    imageUrl: "not-stored",
    resultSpecies: result.species,
    confidence: result.confidence,
    summary: result.summary,
    careTips: result.careTips,
    toxicity: result.toxicity,
  });

  return res
    .status(200)
    .json(new ApiResponse(200, { ...result, identificationId: record._id }, "Plant identified"));
});

// GET /api/ai/identify/history
export const getIdentificationHistory = asyncHandler(async (req: Request, res: Response) => {
  const history = await Identification.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(20);
  return res.status(200).json(new ApiResponse(200, history));
});
