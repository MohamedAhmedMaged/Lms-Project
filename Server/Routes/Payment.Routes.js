import { Router } from "express";
import { paymentController } from "../Controllers/PaymentController.js";
import {
  authenticate,
  optionalAuthenticate,
  authorize,
} from "../Middlewares/Auth.Middleware.js";

const router = Router();

// Webhook endpoint (no auth required - handled by Stripe signature)
// Note: This should be mounted at /api/v1/payments/webhook in App.js
export const webhookHandler = paymentController.HandleWebhook;

// Verify payment (no strict auth required - uses Stripe session_id for identification)
router.post("/verify", optionalAuthenticate, paymentController.VerifyPayment);

// All other payment routes require authentication
router.use(authenticate);

// Create checkout session
router.post("/checkout", paymentController.CreateCheckout);

// Get payment history
router.get("/history", paymentController.GetPaymentHistory);

// Get specific payment
router.get("/:id", paymentController.GetPaymentById);

// Process refund (student only)
router.post(
  "/:id/refund",
  authorize("student"),
  paymentController.ProcessRefund,
);

export { router as PaymentRouter };
