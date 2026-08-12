import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
    conversationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Conversation', required: true,
    },
    senderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User', required: true,
    },
    body: { type: String, required: true, maxlength: 4000, trim: true },
    clientMessageId: { type: String, required: true },
    deletedAt: { type: Date, default: null },
}, { timestamps: true });

messageSchema.index({
    conversationId: 1, _id: -1
}, { unique: true });
export const Message = mongoose.model('Message', messageSchema);