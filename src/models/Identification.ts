import { Schema, model, Document } from "mongoose";

export interface IIdentification extends Document {
  userId: string;
  imageUrl: string;
  resultSpecies: string;
  confidence: string;
  summary: string;
  careTips: string[];
  toxicity?: string;
  rawResponse?: string;
  createdAt: Date;
}

const identificationSchema = new Schema<IIdentification>(
  {
    userId: { type: String, required: true, index: true },
    imageUrl: { type: String, required: true },
    resultSpecies: { type: String, required: true },
    confidence: { type: String, required: true },
    summary: { type: String, required: true },
    careTips: { type: [String], default: [] },
    toxicity: { type: String },
    rawResponse: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const Identification = model<IIdentification>("Identification", identificationSchema);
