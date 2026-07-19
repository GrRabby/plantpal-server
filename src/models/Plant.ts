import { Schema, model, Document, Types } from "mongoose";

export type CareDifficulty = "Easy" | "Medium" | "Hard";
export type LightRequirement = "Low" | "Medium" | "Bright Indirect" | "Full Sun";
export type PlantCategory =
  | "Indoor"
  | "Outdoor"
  | "Succulent"
  | "Flowering"
  | "Air-Purifying"
  | "Herb"
  | "Other";

export interface IPlant extends Document {
  title: string;
  shortDescription: string;
  fullDescription: string;
  price: number;
  category: PlantCategory;
  careDifficulty: CareDifficulty;
  lightRequirement: LightRequirement;
  waterFrequency: string;
  toxicity: "Pet-Safe" | "Toxic to Pets" | "Unknown";
  images: string[];
  location: string;
  sellerId: Types.ObjectId | string;
  sellerName: string;
  status: "Active" | "Sold";
  rating: number;
  reviewCount: number;
  aiCareGuide?: string;
  aiGenerated: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const plantSchema = new Schema<IPlant>(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    shortDescription: { type: String, required: true, trim: true, maxlength: 200 },
    fullDescription: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    category: {
      type: String,
      required: true,
      enum: ["Indoor", "Outdoor", "Succulent", "Flowering", "Air-Purifying", "Herb", "Other"],
    },
    careDifficulty: {
      type: String,
      required: true,
      enum: ["Easy", "Medium", "Hard"],
    },
    lightRequirement: {
      type: String,
      required: true,
      enum: ["Low", "Medium", "Bright Indirect", "Full Sun"],
    },
    waterFrequency: { type: String, required: true, default: "Weekly" },
    toxicity: {
      type: String,
      enum: ["Pet-Safe", "Toxic to Pets", "Unknown"],
      default: "Unknown",
    },
    images: { type: [String], default: [] },
    location: { type: String, required: true, trim: true },
    sellerId: { type: String, required: true, index: true },
    sellerName: { type: String, required: true },
    status: { type: String, enum: ["Active", "Sold"], default: "Active" },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    aiCareGuide: { type: String },
    aiGenerated: { type: Boolean, default: false },
  },
  { timestamps: true }
);

plantSchema.index({ title: "text", shortDescription: "text" });
plantSchema.index({ category: 1, price: 1, careDifficulty: 1 });

export const Plant = model<IPlant>("Plant", plantSchema);
