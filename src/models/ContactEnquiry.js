import mongoose from "mongoose";

const contactEnquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 200 },
    phone: { type: String, default: "", trim: true, maxlength: 30 },
    message: { type: String, required: true, trim: true, maxlength: 5000 },
    status: {
      type: String,
      enum: ["new", "read", "replied", "archived"],
      default: "new",
      index: true,
    },
    adminNote: { type: String, default: "", maxlength: 2000 },
  },
  { timestamps: true }
);

contactEnquirySchema.index({ createdAt: -1 });
contactEnquirySchema.index({ email: 1 });

export default mongoose.model("ContactEnquiry", contactEnquirySchema);
