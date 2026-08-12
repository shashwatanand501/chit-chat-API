// Import Zod for validating incoming HTTP request payload shapes
import { z } from 'zod';
// Import Mongoose to work with MongoDB object types (like ObjectId)
import mongoose from 'mongoose';
// Import the User model to query user accounts from MongoDB
import { User } from '../models/User.js';
// Import the Conversation model to create and query chat rooms
import { Conversation } from '../models/Conversation.js';
// Import the Message model to count unread chat messages
import { Message } from '../models/Message.js';

// Define a Zod validation schema ensuring 'username' is a string between 1 and 30 characters
const openDmSchema = z.object({ username: z.string().min(1).max(30) });

// Controller function to open an existing 1-on-1 DM or create a new one
export async function openDm(req, res) {
  // Validate and extract the 'username' from the request body against the Zod schema
  const { username } = openDmSchema.parse(req.body);

  // Search for the target user in the DB by username
  console.log("Searching for user:", username);
  const other = await User.findOne({ username })
    // Enable case-insensitive searching so "bob" matches "Bob"
    .collation({ locale: 'en', strength: 2 })
    // Only return the user's ID, username, and display name for security/performance
    .select('_id username displayName')
    // Return a plain JS object instead of a full Mongoose document
    .lean();

  // If the target user doesn't exist in the database, return a 404 Not Found response
  if (!other) return res.status(404).json({ error: 'User not found' });
  // If the user tries to start a chat with themselves, return a 400 Bad Request error
  if (other._id.toString() === req.user.id)
    return res.status(400).json({ error: 'Cannot message yourself' });

  // Generate a standardized deterministic key (e.g., "id1_id2") to prevent duplicate rooms
  const dmKey = Conversation.buildDmKey(req.user.id, other._id);

  try {
    // Attempt to create and save a new DM conversation document in MongoDB
    const convo = await Conversation.create({
      type: 'dm', // Set room type to 'dm'
      dmKey,     // Attach the unique deterministic string key
      participants: [{ userId: req.user.id }, { userId: other._id }], // Add both users
    });
    // Return 201 Created status with the newly formatted conversation object
    return res.status(201).json({ conversation: shapeDm(convo.toObject(), other) });
  } catch (err) {
    // Catch MongoDB code 11000 (duplicate key error) if this DM already exists in DB
    if (err.code === 11000) {
      // Find the already existing conversation document using the dmKey
      const existing = await Conversation.findOne({ dmKey }).lean();
      // Return 200 OK with the existing conversation object instead of throwing an error
      return res.status(200).json({ conversation: shapeDm(existing, other) });
    }
    // If the error was something else (e.g., DB crash), throw it forward
    throw err;
  }
}

// Helper function to format raw conversation objects before sending to the client
function shapeDm(convo, other) {
  return {
    _id: convo._id,                           // The database ID of the conversation
    type: convo.type,                         // Room type ("dm" or "group")
    otherUser: other,                         // Information of the user you are talking to
    lastMessage: convo.lastMessage ?? null,   // Latest message snapshot (or null if brand new)
    unreadCount: 0,                           // Set unread count to 0 for a newly opened chat
    updatedAt: convo.updatedAt,               // Last timestamp when conversation was updated
  };
}

// Controller function to list all active conversations for the logged-in user (Inbox screen)
export async function listConversations(req, res) {
  // Convert logged-in user's string ID into a formal MongoDB ObjectId
  const meId = new mongoose.Types.ObjectId(req.user.id);

  // Search for conversations where the logged-in user is listed as a participant
  const convos = await Conversation.find({ 'participants.userId': meId })
    // Sort conversations so the most recently active chats appear at the top
    .sort({ updatedAt: -1 })
    // Limit result set to a maximum of 50 conversations for pagination/performance
    .limit(50)
    // Replace user ObjectIds inside 'participants' with actual user profile details
    .populate('participants.userId', 'username displayName lastSeenAt')
    // Convert Mongoose documents into plain JS objects
    .lean();

  // Map through each conversation concurrently to calculate unread message counts
  const result = await Promise.all(convos.map(async (c) => {
    // Extract the logged-in user's participant entry from the conversation
    const me = c.participants.find((p) => p.userId?._id?.equals(meId));
    // Extract all other participants in the room excluding the logged-in user
    const others = c.participants.filter((p) => !p.userId?._id?.equals(meId));

    // Base query filter to find unread messages in this conversation
    const unreadFilter = {
      conversationId: c._id,   // Must belong to this conversation
      senderId: { $ne: meId }, // Must NOT be sent by the logged-in user
      deletedAt: null,        // Must NOT be deleted messages
    };
    // If user has read messages before, only count messages created AFTER their lastReadMessageId
    if (me?.lastReadMessageId) unreadFilter._id = { $gt: me.lastReadMessageId };

    // Execute the database count for messages matching the unread filter
    const unreadCount = await Message.countDocuments(unreadFilter);

    // Construct and return the formatted conversation object for the inbox list
    return {
      _id: c._id,                                                     // Conversation ID
      type: c.type,                                                   // Room type ("dm" or "group")
      otherUser: c.type === 'dm' ? others[0]?.userId ?? null : null,  // Target user details (if DM)
      participants: c.type === 'group' ? others.map((p) => p.userId) : undefined, // Group participants
      lastMessage: c.lastMessage ?? null,                             // Latest message preview
      unreadCount,                                                    // Calculated unread messages
      updatedAt: c.updatedAt,                                         // Last updated timestamp
    };
  }));

  // Return the processed list of conversations in the JSON response
  res.json({ conversations: result });
}

// Zod validation schema ensuring 'lastReadMessageId' is a valid MongoDB ObjectId string
const markReadSchema = z.object({
  lastReadMessageId: z.string().refine(mongoose.isValidObjectId, 'Invalid id'),
});

// Controller function to update a user's read receipt when they open/scroll a chat
export async function markRead(req, res) {
  // Validate request body to ensure it contains a valid message ObjectId
  const { lastReadMessageId } = markReadSchema.parse(req.body);

  // Update the conversation participant sub-document matching the logged-in user
  const updated = await Conversation.updateOne(
    { _id: req.params.id, 'participants.userId': req.user.id },            // Match criteria
    { $set: { 'participants.$.lastReadMessageId': lastReadMessageId } }    // Set positional match
  );

  // If no matching conversation/participant was found, return a 404 error
  if (updated.matchedCount === 0)
    return res.status(404).json({ error: 'Not found' });

  // Return success response to the client
  res.json({ ok: true });
}