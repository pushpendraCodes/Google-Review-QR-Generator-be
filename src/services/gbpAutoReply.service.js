import GoogleBusinessConnection from "../models/GoogleBusinessConnection.js";
import GbpReview from "../models/GbpReview.js";
import User from "../models/User.js";
import { generateOwnerReplySuggestion } from "./ai.service.js";
import { postReviewReply, syncReviewsForUser } from "./googleBusiness.service.js";
import { hasActivePaidPlan } from "../utils/helpers.js";

const PLAN_RANK = { free: 0, starter: 1, pro: 2, agency: 3 };
const MAX_PER_CONNECTION = 5;

export function normalizeAutoReplySettings(input = {}) {
  const minStars = Math.min(5, Math.max(1, Number(input.minStars) || 4));
  let maxStars = Math.min(5, Math.max(1, Number(input.maxStars) || 5));
  if (maxStars < minStars) maxStars = minStars;
  const delayMinutes = Math.min(10080, Math.max(0, Number(input.delayMinutes) ?? 60));
  return {
    enabled: Boolean(input.enabled),
    minStars,
    maxStars,
    delayMinutes,
  };
}

export function serializeAutoReply(connection) {
  const ar = connection?.autoReply || {};
  return {
    enabled: Boolean(ar.enabled),
    minStars: ar.minStars ?? 4,
    maxStars: ar.maxStars ?? 5,
    delayMinutes: ar.delayMinutes ?? 60,
    lastRunAt: ar.lastRunAt || null,
    lastError: ar.lastError || "",
    repliedCount: ar.repliedCount || 0,
  };
}

function isProPlusUser(user) {
  if (!user) return false;
  const rank = PLAN_RANK[user.plan || "free"] ?? 0;
  return rank >= 2 && hasActivePaidPlan(user);
}

/**
 * Process auto-replies for one GBP connection.
 * @returns {{ posted: number, skipped: number, error?: string }}
 */
export async function processAutoReplyForConnection(connection, { syncFirst = true } = {}) {
  const user = await User.findById(connection.owner).lean();
  if (!isProPlusUser(user)) {
    return { posted: 0, skipped: 0, error: "Active Pro or Agency plan required." };
  }
  if (!connection.autoReply?.enabled) {
    return { posted: 0, skipped: 0 };
  }
  if (!connection.selectedLocationResourceName) {
    return { posted: 0, skipped: 0, error: "Select a Google Business location first." };
  }

  const settings = serializeAutoReply(connection);

  try {
    if (syncFirst) {
      try {
        await syncReviewsForUser(connection.owner);
      } catch (err) {
        // Continue with cached unreplied reviews if sync fails.
        console.warn(`GBP auto-reply sync failed for ${connection.owner}:`, err.message);
      }
    }

    const cutoff = new Date(Date.now() - settings.delayMinutes * 60 * 1000);
    const candidates = await GbpReview.find({
      owner: connection.owner,
      locationResourceName: connection.selectedLocationResourceName,
      replyStatus: "unreplied",
      starRating: { $gte: settings.minStars, $lte: settings.maxStars },
      $or: [
        { createTime: { $lte: cutoff } },
        { createTime: null, createdAt: { $lte: cutoff } },
      ],
    })
      .sort({ createTime: 1 })
      .limit(MAX_PER_CONNECTION);

    const location = connection.locations?.find(
      (l) => l.locationResourceName === connection.selectedLocationResourceName
    );
    const businessName = location?.title || user.businessName || user.name || "our business";

    let posted = 0;
    for (const review of candidates) {
      try {
        const suggestion = await generateOwnerReplySuggestion({
          businessName,
          reviewerName: review.reviewerDisplayName,
          starRating: review.starRating,
          reviewText: review.comment,
        });
        if (!suggestion?.trim()) continue;

        await postReviewReply(connection.owner, review.reviewResourceName, suggestion);
        await GbpReview.updateOne(
          { _id: review._id },
          { $set: { autoReplied: true, autoRepliedAt: new Date() } }
        );
        posted += 1;
      } catch (err) {
        console.error(
          `GBP auto-reply failed for review ${review.googleReviewId}:`,
          err.message
        );
      }
    }

    await GoogleBusinessConnection.updateOne(
      { _id: connection._id },
      {
        $set: {
          "autoReply.lastRunAt": new Date(),
          "autoReply.lastError": "",
        },
        $inc: { "autoReply.repliedCount": posted },
      }
    );

    return { posted, skipped: Math.max(0, candidates.length - posted) };
  } catch (err) {
    await GoogleBusinessConnection.updateOne(
      { _id: connection._id },
      {
        $set: {
          "autoReply.lastRunAt": new Date(),
          "autoReply.lastError": err.message || "Auto-reply failed",
        },
      }
    );
    return { posted: 0, skipped: 0, error: err.message };
  }
}

/** Cron entry: process every connection with auto-reply enabled. */
export async function runGbpAutoReplyJob() {
  const connections = await GoogleBusinessConnection.find({
    status: "active",
    "autoReply.enabled": true,
    selectedLocationResourceName: { $ne: "" },
  });

  let totalPosted = 0;
  for (const connection of connections) {
    const result = await processAutoReplyForConnection(connection, { syncFirst: true });
    totalPosted += result.posted || 0;
  }
  return { connections: connections.length, posted: totalPosted };
}
