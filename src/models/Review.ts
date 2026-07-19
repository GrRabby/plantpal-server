import { Schema, model, Document, Types } from "mongoose";

export interface IReview extends Document {
  plantId: Types.ObjectId;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    plantId: { type: Schema.Types.ObjectId, ref: "Plant", required: true, index: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

// One review per user per plant
reviewSchema.index({ plantId: 1, userId: 1 }, { unique: true });

export const Review = model<IReview>("Review", reviewSchema);
