import express from "express";
import cors from "cors";
import passport from "passport";
import "./config/passport.js";
import cookieParser from "cookie-parser";

import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import qrRoutes from "./routes/qr.routes.js";
import subscriptionRoutes from "./routes/subscription.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";
import placesRoutes from "./routes/places.routes.js";
import contactRoutes from "./routes/contactRoute.js";
import platformReviewRoutes from "./routes/platformReview.routes.js";
import gbpRoutes from "./routes/gbp.routes.js";
import teamRoutes from "./routes/team.routes.js";
import clientsRoutes from "./routes/clients.routes.js";
import clientPortalRoutes from "./routes/clientPortal.routes.js";
import adminAuthRoutes from "./routes/admin/auth.routes.js";
import adminDashboardRoutes from "./routes/admin/dashboard.routes.js";
import adminUsersRoutes from "./routes/admin/users.routes.js";
import adminRevenueRoutes from "./routes/admin/revenue.routes.js";
import adminQRCodesRoutes from "./routes/admin/qrcodes.routes.js";
import adminPlatformReviewsRoutes from "./routes/admin/platformReviews.routes.js";
import adminSettingsRoutes from "./routes/admin/settings.routes.js";
import adminEnquiriesRoutes from "./routes/admin/enquiries.routes.js";

const app = express();

// ─── CORS ────────────────────────────────────────────────────────────────────
app.use(
  cors({
    origin: ["http://localhost:3000","http://localhost:5173", "https://admin.getreviewqr.com", "https://www.getreviewqr.com",],
    credentials: true,
  })
);

// ─── Body parsers ─────────────────────────────────────────────────────────────
// Raw body needed for payment webhook signature verification
app.use("/api/subscription/webhook", express.raw({ type: "application/json" }));
app.use("/api/subscription/lemon-webhook", express.raw({ type: "application/json" }));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// cookie parser
app.use(cookieParser());

// ─── Passport (Google OAuth session-less) ─────────────────────────────────────
app.use(passport.initialize());

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/qr", qrRoutes);
app.use("/api/subscription", subscriptionRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/places", placesRoutes);         // business search
app.use("/r", qrRoutes);                      // scan redirect /r/:shortCode
app.use("/api/contact", contactRoutes);
app.use("/api/reviews", platformReviewRoutes);
app.use("/api/gbp", gbpRoutes);
app.use("/api/team", teamRoutes);
app.use("/api/clients", clientsRoutes);
app.use("/api/client-portal", clientPortalRoutes);


// admin routes
app.use("/api/admin/auth", adminAuthRoutes);
app.use("/api/admin/dashboard", adminDashboardRoutes);
app.use("/api/admin/users", adminUsersRoutes);
app.use("/api/admin/revenue", adminRevenueRoutes);
app.use("/api/admin/qrCodes", adminQRCodesRoutes);
app.use("/api/admin/platform-reviews", adminPlatformReviewsRoutes);
app.use("/api/admin/settings", adminSettingsRoutes);
app.use("/api/admin/enquiries", adminEnquiriesRoutes);




// ─── Health check ─────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => res.json({ status: "ok" }));

// ─── 404 ──────────────────────────────────────────────────────────────────────
app.use((_req, res) => res.status(404).json({ message: "Route not found" }));

// ─── Global error handler ─────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error("Unhandled error:", err);
  res.status(err.status || 500).json({ message: err.message || "Internal server error" });
});

export default app;
