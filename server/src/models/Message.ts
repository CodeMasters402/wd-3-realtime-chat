import mongoose, { Schema } from "mongoose";

const messageSchema = new Schema(
  {
    conversation: { type: Schema.Types.ObjectId, ref: "Conversation", required: true, index: true },
    sender: { type: Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, default: "", maxlength: 4000 },
    attachment: {
      type: new Schema(
        {
          url: { type: String, required: true },
          name: { type: String, required: true },
          mimeType: { type: String, required: true },
          size: { type: Number, required: true },
        },
        { _id: false },
      ),
      default: null,
    },
    readBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true },
);
messageSchema.index({ conversation: 1, createdAt: -1 });

export const Message = mongoose.models.Message ?? mongoose.model("Message", messageSchema);

export function publicMessage(m: any) {
  return {
    id: String(m._id),
    conversationId: String(m.conversation),
    senderId: String(m.sender),
    text: m.text,
    attachment: m.attachment ?? null,
    readBy: (m.readBy ?? []).map(String),
    createdAt: m.createdAt,
  };
}
