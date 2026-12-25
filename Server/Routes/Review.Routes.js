import { Router } from "express";
import { reviewService } from "../Services/ReviewService.js";
import { authenticate, authorize } from "../Middlewares/Auth.Middleware.js";
import { catchAsync } from "../Utils/catchAsync.js";

const router = Router();

// Get current user's reviews (must be before /courses/:courseId)
router.get(
  "/my-reviews",
  authenticate,
  catchAsync(async (req, res) => {
    const reviews = await reviewService.GetUserReviews(req.user.id);

    res.status(200).json({
      status: "success",
      results: reviews.length,
      data: reviews,
    });
  }),
);

// Get reviews for a course (public)
router.get(
  "/courses/:courseId/reviews",
  catchAsync(async (req, res) => {
    const reviews = await reviewService.GetCourseReviews(req.params.courseId);

    res.status(200).json({
      status: "success",
      results: reviews.length,
      data: reviews,
    });
  }),
);

// Create review (student only)
router.post(
  "/courses/:courseId/reviews",
  authenticate,
  authorize("student"),
  catchAsync(async (req, res) => {
    const reviewData = {
      studentId: req.user.id,
      courseId: req.params.courseId,
      ...req.body,
    };

    const review = await reviewService.CreateReview(reviewData);

    res.status(201).json({
      status: "success",
      data: review,
    });
  }),
);

// Update review (student only - own reviews)
router.put(
  "/courses/:courseId/reviews/:reviewId",
  authenticate,
  authorize("student"),
  catchAsync(async (req, res) => {
    const review = await reviewService.UpdateReview(
      req.params.reviewId,
      req.user.id,
      req.body,
    );

    res.status(200).json({
      status: "success",
      data: review,
    });
  }),
);

// Delete review (student only - own reviews)
router.delete(
  "/courses/:courseId/reviews/:reviewId",
  authenticate,
  authorize("student"),
  catchAsync(async (req, res) => {
    const result = await reviewService.DeleteReview(
      req.params.reviewId,
      req.user.id,
    );

    res.status(200).json({
      status: "success",
      data: result,
    });
  }),
);

export { router as ReviewRouter };
