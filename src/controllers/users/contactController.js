import ContactEnquiry from "../../models/ContactEnquiry.js";
import { sendEnquiryEmail } from "../../services/email.service.js";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Keep digits and leading +; empty string if nothing useful. */
const normalizePhone = (raw) => {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const digits = trimmed.replace(/[^\d+]/g, "");
  // Strip spaces already; allow + and digits only
  const cleaned = digits.replace(/(?!^)\+/g, "");
  return cleaned.slice(0, 30);
};

const isValidPhone = (phone) => {
  if (!phone) return true;
  const digitsOnly = phone.replace(/\D/g, "");
  return digitsOnly.length >= 8 && digitsOnly.length <= 15;
};

export const sendEnquiry = async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const message = String(req.body?.message || "").trim();
    const phone = normalizePhone(req.body?.phone);

    if (!name || !email || !message) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and message are required.",
      });
    }

    if (name.length > 120) {
      return res.status(400).json({ success: false, message: "Name is too long." });
    }

    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    if (!isValidPhone(phone)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid phone number (8–15 digits).",
      });
    }

    if (message.length < 5) {
      return res.status(400).json({
        success: false,
        message: "Please write a slightly longer message.",
      });
    }

    if (message.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Message is too long (max 5000 characters).",
      });
    }

    const enquiry = await ContactEnquiry.create({
      name,
      email,
      phone,
      message,
      status: "new",
    });

    // Email is best-effort — enquiry is already saved for the admin panel.
    try {
      await sendEnquiryEmail({ name, email, phone, message });
    } catch (mailErr) {
      console.error("Enquiry email failed (saved to DB):", mailErr.message);
    }

    return res.status(200).json({
      success: true,
      message: "Your enquiry has been sent. We'll get back to you soon!",
      id: enquiry._id,
    });
  } catch (err) {
    console.error("Enquiry error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to send enquiry. Please try again later.",
    });
  }
};
