import mongoose from "mongoose";

const locationSchema = new mongoose.Schema(
  {
    locationResourceName: { type: String, required: true },
    title: { type: String, default: "" },
    placeId: { type: String, default: "" },
    address: { type: String, default: "" },
  },
  { _id: false }
);

const googleBusinessConnectionSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    googleAccountResourceName: { type: String, default: "" },
    googleAccountDisplayName: { type: String, default: "" },
    accessTokenEnc: { type: String, default: "" },
    refreshTokenEnc: { type: String, default: "" },
    accessTokenExpiresAt: { type: Date, default: null },
    scopes: [{ type: String }],
    locations: [locationSchema],
    selectedLocationResourceName: { type: String, default: "" },
    status: {
      type: String,
      enum: ["active", "revoked", "error"],
      default: "active",
    },
    lastError: { type: String, default: "" },
    connectedAt: { type: Date, default: Date.now },
    lastSyncAt: { type: Date, default: null },
    /** Auto-post AI replies to unreplied Google reviews that match star rules. */
    autoReply: {
      enabled: { type: Boolean, default: false },
      /** Inclusive star range (default: only 4–5★ for safety). */
      minStars: { type: Number, min: 1, max: 5, default: 4 },
      maxStars: { type: Number, min: 1, max: 5, default: 5 },
      /** Wait this long after the review is created before auto-posting. */
      delayMinutes: { type: Number, min: 0, max: 10080, default: 60 },
      lastRunAt: { type: Date, default: null },
      lastError: { type: String, default: "" },
      repliedCount: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

export default mongoose.model(
  "GoogleBusinessConnection",
  googleBusinessConnectionSchema
);
