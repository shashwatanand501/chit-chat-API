import { z } from 'zod';
import mongoose from 'mongoose';
import { createMessage, listMessages } from '../services/messageService.js';

const sendMessageSchema = z.object({
  body: z.string().min(1).max(4000),
  clientMessageId: z.string().min(1),
});

export async function sendMessage(req, res) {
  const { body, clientMessageId } = sendMessageSchema.parse(req.body);

  const { message, duplicate } = await createMessage({
    conversationId: req.params.id,
    senderId: req.user.id,
    body,
    clientMessageId,
  });

  res.status(duplicate ? 200 : 201).json({ message });
}

const listMessagesSchema = z.object({
  before: z.string().refine(mongoose.isValidObjectId, 'Invalid id').optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

export async function getMessages(req, res) {
  const { before, limit } = listMessagesSchema.parse(req.query);

  const result = await listMessages({
    conversationId: req.params.id,
    userId: req.user.id,
    before,
    limit,
  });

  res.json(result);
}
