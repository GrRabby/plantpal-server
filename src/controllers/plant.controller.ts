import { Request, Response } from "express";
import { Types } from "mongoose";
import { Plant } from "../models/Plant";
import { ApiError } from "../utils/ApiError";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

// GET /api/plants  — explore page: search + filter + sort + pagination
export const getPlants = asyncHandler(async (req: Request, res: Response) => {
  const {
    search,
    category,
    careDifficulty,
    minPrice,
    maxPrice,
    sort = "newest",
    page = "1",
    limit = "12",
  } = req.query as Record<string, string>;

  const filter: Record<string, unknown> = { status: "Active" };

  if (search) {
    filter.$text = { $search: search };
  }
  if (category) filter.category = category;
  if (careDifficulty) filter.careDifficulty = careDifficulty;
  if (minPrice || maxPrice) {
    filter.price = {
      ...(minPrice ? { $gte: Number(minPrice) } : {}),
      ...(maxPrice ? { $lte: Number(maxPrice) } : {}),
    };
  }

  const sortMap: Record<string, Record<string, 1 | -1>> = {
    newest: { createdAt: -1 },
    "price-asc": { price: 1 },
    "price-desc": { price: -1 },
    rating: { rating: -1 },
  };

  const pageNum = Math.max(Number(page) || 1, 1);
  const limitNum = Math.min(Math.max(Number(limit) || 12, 1), 50);
  const skip = (pageNum - 1) * limitNum;

  const [plants, total] = await Promise.all([
    Plant.find(filter)
      .sort(sortMap[sort] || sortMap.newest)
      .skip(skip)
      .limit(limitNum),
    Plant.countDocuments(filter),
  ]);

  return res.status(200).json(
    new ApiResponse(200, {
      plants,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    })
  );
});

// GET /api/plants/:id
export const getPlantById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!Types.ObjectId.isValid(id)) throw new ApiError(400, "Invalid plant id");

  const plant = await Plant.findById(id);
  if (!plant) throw new ApiError(404, "Plant not found");

  const related = await Plant.find({
    _id: { $ne: plant._id },
    category: plant.category,
    status: "Active",
  }).limit(4);

  return res.status(200).json(new ApiResponse(200, { plant, related }));
});

// GET /api/plants/mine — manage page: current user's own listings
export const getMyPlants = asyncHandler(async (req: Request, res: Response) => {
  const plants = await Plant.find({ sellerId: req.user!.id }).sort({ createdAt: -1 });
  return res.status(200).json(new ApiResponse(200, plants));
});

// POST /api/plants
export const createPlant = asyncHandler(async (req: Request, res: Response) => {
  const {
    title,
    shortDescription,
    fullDescription,
    price,
    category,
    careDifficulty,
    lightRequirement,
    waterFrequency,
    toxicity,
    images,
    location,
    aiGenerated,
  } = req.body;

  if (!title || !shortDescription || !fullDescription || price === undefined || !category) {
    throw new ApiError(400, "Missing required plant fields");
  }

  const plant = await Plant.create({
    title,
    shortDescription,
    fullDescription,
    price,
    category,
    careDifficulty,
    lightRequirement,
    waterFrequency,
    toxicity,
    images: images || [],
    location,
    sellerId: req.user!.id,
    sellerName: req.user!.name,
    aiGenerated: Boolean(aiGenerated),
    aiCareGuide: aiGenerated ? fullDescription : undefined,
  });

  return res.status(201).json(new ApiResponse(201, plant, "Plant listed successfully"));
});

// PATCH /api/plants/:id
export const updatePlant = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!Types.ObjectId.isValid(id)) throw new ApiError(400, "Invalid plant id");

  const plant = await Plant.findById(id);
  if (!plant) throw new ApiError(404, "Plant not found");
  if (plant.sellerId.toString() !== req.user!.id) {
    throw new ApiError(403, "You can only edit your own listings");
  }

  const allowedFields = [
    "title",
    "shortDescription",
    "fullDescription",
    "price",
    "category",
    "careDifficulty",
    "lightRequirement",
    "waterFrequency",
    "toxicity",
    "images",
    "location",
    "status",
  ] as const;

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      (plant as unknown as Record<string, unknown>)[field] = req.body[field];
    }
  });

  await plant.save();
  return res.status(200).json(new ApiResponse(200, plant, "Plant updated successfully"));
});

// DELETE /api/plants/:id
export const deletePlant = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!Types.ObjectId.isValid(id)) throw new ApiError(400, "Invalid plant id");

  const plant = await Plant.findById(id);
  if (!plant) throw new ApiError(404, "Plant not found");
  if (plant.sellerId.toString() !== req.user!.id) {
    throw new ApiError(403, "You can only delete your own listings");
  }

  await plant.deleteOne();
  return res.status(200).json(new ApiResponse(200, { id }, "Plant deleted successfully"));
});
