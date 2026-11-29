import ContactEnquiry from "../../models/ContactEnquiry.js";
import { sendEnquiryReplyEmail } from "../../services/email.service.js";

/**
 * GET /api/admin/enquiries/stats
 */
export const getEnquiryStats = async (_req, res) => {
  try {
    const [total, byStatus, last30] = await Promise.all([
      ContactEnquiry.countDocuments(),
      ContactEnquiry.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      ContactEnquiry.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 30 * 86400000) },
      }),
    ]);

    const statusMap = { new: 0, read: 0, replied: 0, archived: 0 };
    for (const row of byStatus) {
      if (row._id in statusMap) statusMap[row._id] = row.count;
    }

    res.json({
      total,
      last30,
      byStatus: statusMap,
      unread: statusMap.new,
    });
  } catch (err) {
    console.error("Enquiry stats error:", err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * GET /api/admin/enquiries?page&limit&search&status&sort
 */
export const listEnquiries = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const search = String(req.query.search || "").trim();
    const status = String(req.query.status || "").trim();
    const sort = String(req.query.sort || "newest");

    const filter = {};
    if (["new", "read", "replied", "archived"].includes(status)) {
      filter.status = status;
    }
    if (search) {
      const re = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ name: re }, { email: re }, { phone: re }, { message: re }];
    }

    const sortSpec = sort === "oldest" ? { createdAt: 1 } : { createdAt: -1 };

    const [enquiries, total] = await Promise.all([
      ContactEnquiry.find(filter)
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ContactEnquiry.countDocuments(filter),
    ]);

    res.json({
      enquiries,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error("List enquiries error:", err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * PATCH /api/admin/enquiries/:id  { status?, adminNote? }
 */
export const updateEnquiry = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = {};

    if (req.body?.status !== undefined) {
      if (!["new", "read", "replied", "archived"].includes(req.body.status)) {
        return res.status(400).json({ message: "Invalid status." });
      }
      updates.status = req.body.status;
    }

    if (req.body?.adminNote !== undefined) {
      updates.adminNote = String(req.body.adminNote || "").slice(0, 2000);
    }

    if (!Object.keys(updates).length) {
      return res.status(400).json({ message: "Nothing to update." });
    }

    const enquiry = await ContactEnquiry.findByIdAndUpdate(id, updates, { new: true });
    if (!enquiry) return res.status(404).json({ message: "Enquiry not found." });

    res.json({ message: "Enquiry updated.", enquiry });
  } catch (err) {
    console.error("Update enquiry error:", err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * POST /api/admin/enquiries/:id/reply  { subject?, message }
 * Sends email via SMTP and marks enquiry as replied.
 */
export const replyEnquiry = async (req, res) => {
  try {
    const enquiry = await ContactEnquiry.findById(req.params.id);
    if (!enquiry) return res.status(404).json({ message: "Enquiry not found." });

    const message = String(req.body?.message || "").trim();
    const subject = String(req.body?.subject || "").trim() ||
      "Re: Your enquiry on getreviewqr.com";

    if (!message || message.length < 2) {
      return res.status(400).json({ message: "Reply message is required." });
    }
    if (message.length > 8000) {
      return res.status(400).json({ message: "Reply is too long (max 8000 characters)." });
    }

    await sendEnquiryReplyEmail({
      to: enquiry.email,
      name: enquiry.name,
      subject,
      body: message,
      originalMessage: enquiry.message,
    });

    enquiry.status = "replied";
    if (req.body?.adminNote !== undefined) {
      enquiry.adminNote = String(req.body.adminNote || "").slice(0, 2000);
    } else if (!enquiry.adminNote) {
      enquiry.adminNote = `Replied: ${message.slice(0, 200)}${message.length > 200 ? "…" : ""}`;
    }
    await enquiry.save();

    res.json({ message: "Reply sent.", enquiry });
  } catch (err) {
    console.error("Reply enquiry error:", err);
    res.status(500).json({
      message: err.message || "Failed to send reply email. Check SMTP settings.",
    });
  }
};

/**
 * DELETE /api/admin/enquiries/:id
 */
export const deleteEnquiry = async (req, res) => {
  try {
    const deleted = await ContactEnquiry.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: "Enquiry not found." });
    res.json({ message: "Enquiry deleted." });
  } catch (err) {
    console.error("Delete enquiry error:", err);
    res.status(500).json({ message: err.message });
  }
};
