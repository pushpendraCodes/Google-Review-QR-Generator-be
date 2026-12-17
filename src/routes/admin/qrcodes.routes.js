import { Router } from "express";
import {
  getQRStats,
  listQRCodes,
  getQRCode,
  listQRScans,
  setQRActive,
  updateReviewProfile,
} from "../../controllers/admin/qrcodes.controller.js";
import { adminProtect } from "../../middlewares/admin.middleware.js";

const router = Router();

router.use(adminProtect);

router.get("/stats", getQRStats);
router.get("/", listQRCodes);
router.get("/:id", getQRCode);
router.get("/:id/scans", listQRScans);
router.patch("/:id/active", setQRActive);
router.put("/:id/review-profile", updateReviewProfile);

export default router;
