import { Router } from "express";
import {
  generateCareGuideHandler,
  getIdentificationHistory,
  identifyPlantHandler,
} from "../controllers/ai.controller";
import { requireAuth } from "../middleware/auth.middleware";

const router = Router();

// Both AI features require login (keeps API cost/abuse in check)
router.post("/care-guide", requireAuth, generateCareGuideHandler);
router.post("/identify", requireAuth, identifyPlantHandler);
router.get("/identify/history", requireAuth, getIdentificationHistory);

export default router;
