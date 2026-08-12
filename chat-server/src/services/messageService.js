import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';

export async function assertMember(conversationId, userId) {
    const convo = await Conversation.findOne({
        _id: conversationId,
        'participants.userId': userId,
    }).lean();

    if (!convo) {
        const err = new Error('Not Found');
        err.status = 404;
        throw err;
    }
    return convo;
}

export async function createMessage({ conversationId, senderId, body, clientMessageId }) {
    const convo = await assertMember(conversationId, senderId);

    let message;
    try {
        message = await Message.create({ conversationId, senderId, body, clientMessageId });
    } catch (err) {
        if (err.code === 11000) {
            const existing = await Message.findOne({
                conversationId, senderId, clientMessageId,
            }).lean();
            return { message: existing, duplicate: true, participants: convo.participants };
        }
        throw err;
    }

    await Conversation.updateOne(
        { _id: conversationId },
        {
            $set: {
                lastMessage: {
                    messageId: message._id,
                    senderId,
                    preview: body.slice(0, 120),
                    sentAt: message.createdAt,
                },
                updatedAt: message.createdAt,
            },
            $max: { 'participants.$[me].lastReadMessageId': message._id },
        },
        { arrayFilters: [{ 'me.userId': senderId }] }
    );
    /*$set forces the value to change no matter what.$max says: "Only update this field if the new value (message._id) is GREATER THAN the value already stored in the database." */

    return { message: message.toObject(), duplicate: false, participants: convo.participants };
}

export async function listMessages({ conversationId, userId, before, limit }) {
    await assertMember(conversationId, userId);

    const filter = { conversationId, deletedAt: null };
    if (before) filter._id = { $lt: before };

    const capped = Math.min(limit ?? 30, 50);

    const docs = await Message.find(filter)
        .sort({ _id: -1 })
        .limit(capped + 1)
        .lean();

    const hasMore = docs.length > capped;
    const page = hasMore ? docs.slice(0, capped) : docs;

    return {
        messages: page.reverse(),
        nextCursor: hasMore ? page[0]._id : null,
        hasMore,
    };
}

// Idempotency via clientMessageId: if a client retries a send after losing connection,
// the unique index on { conversationId, senderId, clientMessageId } causes a 11000
// duplicate-key error, which is caught above and returns the existing message instead
// of creating a second one.
//
// $max on lastReadMessageId: only advances the sender's own read pointer forward, so
// their own sent messages never count as unread for them.