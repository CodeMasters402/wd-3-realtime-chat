import mongoose, { Schema } from "mongoose";

const conversationSchema = new Schema(
  {
    participants: [{ type: Schema.Types.ObjectId, ref: "User", required: true }],
    lastMessageAt: { type: Date, default: Date.now },
    lastMessagePreview: { type: String, default: "" },
  },
  { timestamps: true },
);
conversationSchema.index({ participants: 1, lastMessageAt: -1 });

export const Conversation =
  mongoose.models.Conversation ?? mongoose.model("Conversation", conversationSchema);
