import cron from "node-cron";
import { runGbpAutoReplyJob } from "../services/gbpAutoReply.service.js";

async function tick() {
  try {
    console.log("💬 GBP auto-reply job starting…");
    const result = await runGbpAutoReplyJob();
    console.log(
      `💬 GBP auto-reply done — ${result.connections} connection(s), ${result.posted} reply(ies) posted`
    );
  } catch (err) {
    console.error("GBP auto-reply job failed:", err.message);
  }
}

function startGbpAutoReplyJob() {
  // Every 30 minutes — respects per-connection delayMinutes before posting.
  cron.schedule("*/30 * * * *", tick, { timezone: "Asia/Kolkata" });
  console.log("📅 GBP auto-reply cron scheduled (every 30 min IST)");
}

export { startGbpAutoReplyJob, tick as runGbpAutoReplyTick };
