import cron from "node-cron";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import os from "os";
import path from "path";
import {
  uploadRawFile,
  listRawFolder,
  deleteRawFromCloudinary,
} from "../services/cloudinary.service.js";

const execFileAsync = promisify(execFile);

const BACKUP_FOLDER = "db-backups";
const RETENTION_DAYS = Number(process.env.DB_BACKUP_RETENTION_DAYS || 7);

/** Prefer MONGODUMP_PATH when the file exists; otherwise use PATH (`mongodump`). */
const resolveMongodump = async () => {
  const configured = (process.env.MONGODUMP_PATH || "").trim();
  if (configured) {
    try {
      await fs.access(configured);
      return configured;
    } catch {
      console.warn(
        `MONGODUMP_PATH not found (${configured}) — falling back to mongodump on PATH`
      );
    }
  }
  return "mongodump";
};

const stampForFilename = (date = new Date()) => {
  // IST calendar date for the midnight run
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
};

async function pruneOldBackups() {
  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const resources = await listRawFolder(`${BACKUP_FOLDER}/`);
  let deleted = 0;

  for (const resource of resources) {
    const createdAt = new Date(resource.created_at).getTime();
    if (Number.isNaN(createdAt) || createdAt >= cutoff) continue;
    try {
      await deleteRawFromCloudinary(resource.public_id);
      deleted += 1;
      console.log(`🗑️  Deleted old DB backup: ${resource.public_id}`);
    } catch (err) {
      console.error(`Failed deleting backup ${resource.public_id}:`, err.message);
    }
  }

  return deleted;
}

async function runMongoBackup() {
  const uri = (process.env.MONGODB_URI || "").trim();
  if (!uri) throw new Error("MONGODB_URI is not set");

  const dumpBin = await resolveMongodump();
  const stamp = stampForFilename();
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "reviewqr-db-"));
  const archivePath = path.join(tmpDir, `reviewqr-${stamp}.archive.gz`);

  console.log(`🗄️  Starting MongoDB backup (${stamp}) via ${dumpBin}…`);

  try {
    await execFileAsync(
      dumpBin,
      [`--uri=${uri}`, `--archive=${archivePath}`, "--gzip"],
      { windowsHide: true, maxBuffer: 50 * 1024 * 1024 }
    );

    const stat = await fs.stat(archivePath);
    console.log(`📦 Dump ready (${(stat.size / (1024 * 1024)).toFixed(2)} MB) — uploading to Cloudinary…`);

    const uploaded = await uploadRawFile(
      archivePath,
      `reviewqr-${stamp}`,
      BACKUP_FOLDER
    );

    console.log(
      `☁️  DB backup uploaded: ${uploaded.publicId} (${(uploaded.bytes / (1024 * 1024)).toFixed(2)} MB)`
    );
    console.log(`🔗 ${uploaded.url}`);

    const deleted = await pruneOldBackups();
    console.log(
      `✅ MongoDB backup complete. Pruned ${deleted} backup(s) older than ${RETENTION_DAYS} day(s).`
    );

    return { uploaded, deleted, stamp };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

function startMongoBackupJob() {
  // Daily at 12:00 AM IST
  cron.schedule(
    "0 0 * * *",
    async () => {
      try {
        await runMongoBackup();
      } catch (err) {
        console.error("❌ MongoDB backup job failed:", err.message);
      }
    },
    { timezone: "Asia/Kolkata" }
  );
  console.log("📅 MongoDB backup cron scheduled (Daily 12:00 AM IST → Cloudinary)");
}

export { startMongoBackupJob, runMongoBackup, pruneOldBackups };
