import { Request, Response } from "express";
import { Types } from "mongoose";
import { Plant } from "../models/Plant";
import { Review } from "../models/Review";
import { ApiError } from "../utils/ApiError";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

const recalculatePlantRating = async (plantId: string) => {
  const stats = await Review.aggregate([
    { $match: { plantId: new Types.ObjectId(plantId) } },
    { $group: { _id: "$plantId", avgRating: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);

  const { avgRating = 0, count = 0 } = stats[0] || {};
  await Plant.findByIdAndUpdate(plantId, {
    rating: Math.round(avgRating * 10) / 10,
    reviewCount: count,
  });
};

// GET /api/plants/:plantId/reviews
export const getReviews = asyncHandler(async (req: Request, res: Response) => {
  const { plantId } = req.params;
  if (!Types.ObjectId.isValid(plantId)) throw new ApiError(400, "Invalid plant id");

  const reviews = await Review.find({ plantId }).sort({ createdAt: -1 });
  return res.status(200).json(new ApiResponse(200, reviews));
});

// POST /api/plants/:plantId/reviews
export const createReview = asyncHandler(async (req: Request, res: Response) => {
  const { plantId } = req.params;
  const { rating, comment } = req.body;

  if (!Types.ObjectId.isValid(plantId)) throw new ApiError(400, "Invalid plant id");
  if (!rating || !comment) throw new ApiError(400, "rating and comment are required");

  const plant = await Plant.findById(plantId);
  if (!plant) throw new ApiError(404, "Plant not found");

  const existing = await Review.findOne({ plantId, userId: req.user!.id });
  if (existing) throw new ApiError(409, "You have already reviewed this plant");

  const review = await Review.create({
    plantId,
    userId: req.user!.id,
    userName: req.user!.name,
    rating,
    comment,
  });

  await recalculatePlantRating(plantId);

  return res.status(201).json(new ApiResponse(201, review, "Review submitted"));
});

// DELETE /api/reviews/:id
export const deleteReview = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!Types.ObjectId.isValid(id)) throw new ApiError(400, "Invalid review id");

  const review = await Review.findById(id);
  if (!review) throw new ApiError(404, "Review not found");
  if (review.userId !== req.user!.id) throw new ApiError(403, "You can only delete your own review");

  const plantId = review.plantId.toString();
  await review.deleteOne();
  await recalculatePlantRating(plantId);

  return res.status(200).json(new ApiResponse(200, { id }, "Review deleted"));
});
