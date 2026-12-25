import { paymentService } from "../Services/PaymentService.js";
import { catchAsync } from "../Utils/catchAsync.js";

class PaymentController {
  /**
   * Create Stripe Checkout Session
   */
  CreateCheckout = catchAsync(async (req, res) => {
    const result = await paymentService.CreateCheckoutSession(
      req.user.id,
      req.user.email,
    );

    res.status(200).json({
      status: "success",
      data: result,
    });
  });

  /**
   * Handle Stripe Webhook
   */
  HandleWebhook = catchAsync(async (req, res) => {
    const signature = req.headers["stripe-signature"];

    await paymentService.HandleWebhookEvent(req.body, signature);

    res.status(200).json({ received: true });
  });

  /**
   * Verify and Complete Payment
   */
  VerifyPayment = catchAsync(async (req, res) => {
    const { session_id } = req.body;
    const result = await paymentService.VerifyAndCompletePayment(session_id);

    res.status(200).json({
      status: "success",
      data: result,
    });
  });

  /**
   * Get Payment History
   */
  GetPaymentHistory = catchAsync(async (req, res) => {
    const payments = await paymentService.GetPaymentHistory(req.user.id);

    res.status(200).json({
      status: "success",
      results: payments.length,
      data: payments,
    });
  });

  /**
   * Get Payment by ID
   */
  GetPaymentById = catchAsync(async (req, res) => {
    const payment = await paymentService.GetPaymentById(
      req.params.id,
      req.user.id,
    );

    res.status(200).json({
      status: "success",
      data: payment,
    });
  });

  /**
   * Process Refund
   */
  ProcessRefund = catchAsync(async (req, res) => {
    const { reason } = req.body;
    const result = await paymentService.ProcessRefund(
      req.params.id,
      req.user.id,
      reason,
    );

    res.status(200).json({
      status: "success",
      data: result,
    });
  });
}

export const paymentController = new PaymentController();
