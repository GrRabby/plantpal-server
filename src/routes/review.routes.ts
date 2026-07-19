import { Router } from "express";
import { createReview, deleteReview, getReviews } from "../controllers/review.controller";
import { requireAuth } from "../middleware/auth.middleware";

const router = Router({ mergeParams: true });

router.get("/", getReviews);
router.post("/", requireAuth, createReview);
router.delete("/:id", requireAuth, deleteReview);

export default router;
