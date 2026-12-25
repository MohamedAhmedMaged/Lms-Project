import { EnrollmentModel } from "../Models/Enrollment.js";
import { AppError, GenericErrors } from "../Errors/CustomErrors.js";

/**
 * Enrollment Middleware
 *
 * Checks if user is enrolled in a course before allowing access to protected content.
 */
export const requireEnrollment = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const courseId = req.params.courseId || req.body.courseId;

    if (!courseId) {
      return next(new AppError("Course ID is required", 400));
    }

    // Check if user is enrolled
    const enrollment = await EnrollmentModel.findOne({
      student: userId,
      course: courseId,
      status: "active",
    });

    if (!enrollment) {
      return next(
        GenericErrors.noPermission(
          "You must be enrolled in this course to access this content",
        ),
      );
    }

    // Attach enrollment info to request for use in controllers
    req.enrollment = enrollment;

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Optional Enrollment Check
 *
 * Checks enrollment but doesn't block - just attaches info to request.
 */
export const checkEnrollment = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const courseId = req.params.courseId;

    if (userId && courseId) {
      const enrollment = await EnrollmentModel.findOne({
        student: userId,
        course: courseId,
        status: "active",
      });

      req.isEnrolled = !!enrollment;
      req.enrollment = enrollment;
    } else {
      req.isEnrolled = false;
    }

    next();
  } catch (error) {
    next(error);
  }
};
