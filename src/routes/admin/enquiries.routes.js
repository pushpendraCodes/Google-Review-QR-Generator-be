import { Router } from "express";
import {
  getEnquiryStats,
  listEnquiries,
  updateEnquiry,
  replyEnquiry,
  deleteEnquiry,
} from "../../controllers/admin/enquiries.controller.js";
import { adminProtect } from "../../middlewares/admin.middleware.js";

const router = Router();

router.use(adminProtect);

router.get("/stats", getEnquiryStats);
router.get("/", listEnquiries);
router.post("/:id/reply", replyEnquiry);
router.patch("/:id", updateEnquiry);
router.delete("/:id", deleteEnquiry);

export default router;
