import { Router } from "express";
import {
  createPlant,
  deletePlant,
  getMyPlants,
  getPlantById,
  getPlants,
  updatePlant,
} from "../controllers/plant.controller";
import { requireAuth } from "../middleware/auth.middleware";
import reviewRoutes from "./review.routes";

const router = Router();

// Public
router.get("/", getPlants);
router.get("/mine", requireAuth, getMyPlants); // must come before /:id
router.get("/:id", getPlantById);

// Protected
router.post("/", requireAuth, createPlant);
router.patch("/:id", requireAuth, updatePlant);
router.delete("/:id", requireAuth, deletePlant);

// Nested review routes: /api/plants/:plantId/reviews
router.use("/:plantId/reviews", reviewRoutes);

export default router;
