import mongoose from "mongoose";

const participantSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    lastReadMessageId: { type: mongoose.Schema.Types.ObjectId, default: null },
    joinedAt: { type: Date, default: Date.now },
}, { _id: false });

const conversationSchema = new mongoose.Schema({
    type: { type: String, enum: ['dm', 'group'], default: 'dm' },
    dmKey: { type: String, sparse: true, unique: true }, // The sparse: true on dmKey matters — group conversations won't have one, and without sparse the unique index would reject the second group you create (since multiple null values would collide).
    participants: { type: [participantSchema], required: true },
    lastMessage: {
        messageId: mongoose.Schema.Types.ObjectId,
        senderId: mongoose.Schema.Types.ObjectId,
        preview: String,
        sentAt: Date,
    },
}, { timestamps: true });


conversationSchema.index({ 'participants.userId': 1, updatedAt: -1 });

conversationSchema.statics.buildDmKey = (a, b) =>
  [a.toString(), b.toString()].sort().join('_');

export const Conversation = mongoose.model('Conversation', conversationSchema);