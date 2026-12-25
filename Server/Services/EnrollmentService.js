import { EnrollmentModel } from "../Models/Enrollment.js";
import { CourseModel } from "../Models/Course.js";
import { LessonModel } from "../Models/Lesson.js";
import { AppError, GenericErrors } from "../Errors/CustomErrors.js";

class EnrollmentService {
  /**
   * Create new enrollment
   */
  async CreateEnrollment(studentId, courseId) {
    // Check if course exists and is published
    const course = await CourseModel.findOne({
      _id: courseId,
      isPublished: true,
    });

    if (!course) {
      throw GenericErrors.elementNotFound(
        "Course",
        "",
        "not found or not published",
      );
    }

    // Create enrollment (compound unique index catches duplicates)
    let enrollment;
    try {
      enrollment = await EnrollmentModel.create({
        student: studentId,
        course: courseId,
        enrolledAt: new Date(),
        status: "active",
        progress: 0,
      });
    } catch (error) {
      if (error.code === 11000) {
        throw new AppError("You are already enrolled in this course", 409);
      }
      throw error;
    }

    // Update course student count
    await CourseModel.findByIdAndUpdate(courseId, {
      $inc: { totalStudents: 1 },
    });

    return enrollment;
  }

  /**
   * Get enrollment by ID
   */
  async GetEnrollmentById(enrollmentId, studentId) {
    const enrollment = await EnrollmentModel.findOne({
      _id: enrollmentId,
      student: studentId,
    }).populate("course", "title slug thumbnail");

    if (!enrollment) {
      throw GenericErrors.elementNotFound("Enrollment");
    }

    return enrollment;
  }

  /**
   * Get all enrollments for a student
   */
  async GetStudentEnrollments(studentId) {
    const enrollments = await EnrollmentModel.find({ student: studentId })
      .populate("course", "title slug thumbnail instructors averageRating")
      .sort({ enrolledAt: -1 });

    return enrollments;
  }

  /**
   * Update lesson progress
   */
  async UpdateProgress(studentId, courseId, lessonId, progress) {
    // Find enrollment
    const enrollment = await EnrollmentModel.findOne({
      student: studentId,
      course: courseId,
    });

    if (!enrollment) {
      throw GenericErrors.elementNotFound("Enrollment");
    }

    // Check if lesson exists in this course
    const lesson = await LessonModel.findOne({
      _id: lessonId,
      course: courseId,
    });

    if (!lesson) {
      throw GenericErrors.elementNotFound(
        "Lesson",
        "",
        "not found in this course",
      );
    }

    // Check if lesson already completed
    const existingCompletion = enrollment.completedLessons.find(
      (cl) => cl.lesson.toString() === lessonId,
    );

    if (!existingCompletion) {
      // Add to completed lessons
      enrollment.completedLessons.push({
        lesson: lessonId,
        completedAt: new Date(),
      });
    }

    // Calculate overall progress
    const totalLessons = await LessonModel.countDocuments({
      course: courseId,
      isPublished: true,
    });

    const completedCount = enrollment.completedLessons.length;
    enrollment.progress = Math.round((completedCount / totalLessons) * 100);

    // Check if course completed
    if (enrollment.progress >= 100) {
      enrollment.status = "completed";
      enrollment.completedAt = new Date();
    }

    await enrollment.save();

    return enrollment;
  }

  /**
   * Check if student is enrolled in course
   */
  async IsEnrolled(studentId, courseId) {
    const enrollment = await EnrollmentModel.findOne({
      student: studentId,
      course: courseId,
      status: "active",
    });

    return !!enrollment;
  }

  /**
   * Get course progress
   */
  async GetCourseProgress(studentId, courseId) {
    const enrollment = await EnrollmentModel.findOne({
      student: studentId,
      course: courseId,
    }).populate("completedLessons.lesson", "title order");

    if (!enrollment) {
      throw GenericErrors.elementNotFound("Enrollment");
    }

    return {
      progress: enrollment.progress,
      status: enrollment.status,
      completedLessons: enrollment.completedLessons,
      enrolledAt: enrollment.enrolledAt,
      completedAt: enrollment.completedAt,
    };
  }

  /**
   * Drop enrollment (student drops course)
   */
  async DropEnrollment(studentId, enrollmentId) {
    const enrollment = await EnrollmentModel.findOne({
      _id: enrollmentId,
      student: studentId,
    });

    if (!enrollment) {
      throw GenericErrors.elementNotFound("Enrollment");
    }

    enrollment.status = "dropped";
    await enrollment.save();

    // Decrease course student count
    await CourseModel.findByIdAndUpdate(enrollment.course, {
      $inc: { totalStudents: -1 },
    });

    return enrollment;
  }

  /**
   * Get students enrolled in a course (for instructors)
   */
  async GetCourseStudents(courseId, instructorId) {
    // Verify instructor owns the course
    const course = await CourseModel.findOne({
      _id: courseId,
      instructors: { $in: [instructorId] },
    });

    if (!course) {
      throw GenericErrors.elementNotFound(
        "Course",
        "",
        "not found or you do not have permission",
      );
    }

    const enrollments = await EnrollmentModel.find({
      course: courseId,
      status: "active",
    })
      .populate("student", "firstName lastName email avatar")
      .sort({ enrolledAt: -1 });

    return enrollments;
  }
}

export const enrollmentService = new EnrollmentService();
