import "dotenv/config";
import { runMongoBackup } from "../src/jobs/mongoBackup.job.js";

try {
  await runMongoBackup();
  process.exit(0);
} catch (err) {
  console.error("❌ Manual MongoDB backup failed:", err.message);
  process.exit(1);
}
