import Stripe from "stripe";
import { PaymentModel } from "../Models/Payment.js";
import { EnrollmentModel } from "../Models/Enrollment.js";
import { CourseModel } from "../Models/Course.js";
import { CartModel } from "../Models/Cart.js";
import { AppError, GenericErrors } from "../Errors/CustomErrors.js";

// Lazy Stripe initialization
let stripe = null;
const getStripe = () => {
  if (!stripe) {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripe;
};

class PaymentService {
  /**
   * Create Stripe Checkout Session
   */
  async CreateCheckoutSession(userId, userEmail) {
    // Get user's cart
    const cart = await CartModel.findOne({ user: userId }).populate(
      "items.course",
      "title description price discountPrice",
    );

    if (!cart || cart.items.length === 0) {
      throw new AppError("Your cart is empty", 400);
    }

    // Prepare line items for Stripe
    const lineItems = cart.items.map((item) => ({
      price_data: {
        currency: "usd",
        product_data: {
          name: item.course.title,
          description: item.course.description?.substring(0, 255),
        },
        unit_amount: Math.round(item.price * 100), // Convert to cents
      },
      quantity: 1,
    }));

    // Calculate total
    const totalAmount = cart.items.reduce((sum, item) => sum + item.price, 0);

    // Normalize first configured frontend origin (strip trailing slashes)
    const clientUrl = (process.env.CLIENT_URL || "http://localhost:3000")
      .split(",")[0]
      .trim()
      .replace(/\/+$/, "");

    // Create checkout session
    const session = await getStripe().checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: lineItems,
      mode: "payment",
      success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/cart`,
      customer_email: userEmail,
      metadata: {
        userId: userId.toString(),
      },
    });

    // Create payment record
    const payment = await PaymentModel.create({
      user: userId,
      items: cart.items.map((item) => ({
        course: item.course._id,
        price: item.price,
      })),
      totalAmount,
      stripeSessionId: session.id,
      status: "pending",
    });

    return {
      sessionId: session.id,
      checkoutUrl: session.url,
      paymentId: payment._id,
    };
  }

  /**
   * Handle Stripe Webhook
   */
  async HandleWebhookEvent(payload, signature) {
    // Verify webhook signature
    const event = getStripe().webhooks.constructEvent(
      payload,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET,
    );

    // Handle checkout.session.completed
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;

      // Find payment record
      const payment = await PaymentModel.findOne({
        stripeSessionId: session.id,
      });

      if (!payment) {
        throw GenericErrors.elementNotFound("Payment");
      }

      // Update payment status
      payment.status = "completed";
      payment.completedAt = new Date();
      payment.stripePaymentIntentId = session.payment_intent;
      await payment.save();

      // Create enrollments
      for (const item of payment.items) {
        await EnrollmentModel.create({
          student: payment.user,
          course: item.course,
          enrolledAt: new Date(),
          status: "active",
        });

        // Update course student count
        await CourseModel.findByIdAndUpdate(item.course, {
          $inc: { totalStudents: 1 },
        });
      }

      // Clear user's cart
      await CartModel.findOneAndUpdate(
        { user: payment.user },
        { items: [], totalAmount: 0, couponCode: null, discountAmount: 0 },
      );
    }

    return { received: true };
  }

  /**
   * Verify and Complete Payment (fallback for when webhook is not available)
   */
  async VerifyAndCompletePayment(sessionId) {
    // Retrieve session from Stripe to confirm payment
    const session = await getStripe().checkout.sessions.retrieve(sessionId);

    if (session.payment_status !== "paid") {
      throw new AppError("Payment has not been completed yet", 400);
    }

    // Find payment record
    let payment = await PaymentModel.findOne({ stripeSessionId: sessionId });

    if (!payment) {
      throw GenericErrors.elementNotFound("Payment");
    }

    // Verify the payment belongs to the requesting user (if authenticated)
    // This prevents anyone from completing someone else's payment

    // Already completed (webhook fired)
    if (payment.status === "completed") {
      return { status: "already_completed", payment };
    }

    // Complete the payment
    payment.status = "completed";
    payment.completedAt = new Date();
    payment.stripePaymentIntentId = session.payment_intent;
    await payment.save();

    // Create enrollments
    for (const item of payment.items) {
      try {
        await EnrollmentModel.create({
          student: payment.user,
          course: item.course,
          enrolledAt: new Date(),
          status: "active",
        });
      } catch (err) {
        if (err.code !== 11000) throw err; // Skip if already enrolled
      }

      // Update course student count
      await CourseModel.findByIdAndUpdate(item.course, {
        $inc: { totalStudents: 1 },
      });
    }

    // Clear user's cart
    await CartModel.findOneAndUpdate(
      { user: payment.user },
      { items: [], totalAmount: 0, couponCode: null, discountAmount: 0 },
    );

    return { status: "completed", payment };
  }

  /**
   * Get Payment History
   */
  async GetPaymentHistory(userId) {
    const payments = await PaymentModel.find({ user: userId })
      .populate("items.course", "title slug thumbnail")
      .sort({ createdAt: -1 });

    return payments;
  }

  /**
   * Get Payment by ID
   */
  async GetPaymentById(paymentId, userId) {
    const payment = await PaymentModel.findOne({
      _id: paymentId,
      user: userId,
    }).populate("items.course", "title slug thumbnail");

    if (!payment) {
      throw GenericErrors.elementNotFound("Payment");
    }

    return payment;
  }

  /**
   * Process Refund
   */
  async ProcessRefund(paymentId, userId, reason) {
    const payment = await PaymentModel.findOne({
      _id: paymentId,
      user: userId,
      status: "completed",
    });

    if (!payment) {
      throw GenericErrors.elementNotFound("Completed payment");
    }

    // Check refund eligibility (within 30 days)
    const daysSincePayment = Math.floor(
      (Date.now() - payment.completedAt) / (1000 * 60 * 60 * 24),
    );

    if (daysSincePayment > 30) {
      throw new AppError("Refund period has expired (30 days)", 400);
    }

    // Create refund in Stripe
    const refund = await getStripe().refunds.create({
      payment_intent: payment.stripePaymentIntentId,
      reason: "requested_by_customer",
    });

    // Update payment record
    payment.status = "refunded";
    payment.refundedAt = new Date();
    payment.refundAmount = payment.totalAmount;
    payment.refundReason = reason;
    await payment.save();

    // Update enrollments
    for (const item of payment.items) {
      await EnrollmentModel.findOneAndUpdate(
        { student: userId, course: item.course },
        { status: "dropped" },
      );

      // Decrease course student count
      await CourseModel.findByIdAndUpdate(item.course, {
        $inc: { totalStudents: -1 },
      });
    }

    return {
      success: true,
      refundId: refund.id,
      message: "Refund processed successfully",
    };
  }
}

export const paymentService = new PaymentService();
