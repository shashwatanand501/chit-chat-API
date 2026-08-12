import { Router } from 'express';
import { sendMessage, getMessages } from '../controllers/messageController.js';

// mergeParams so this router (mounted at /:id/messages in conversationRoutes.js)
// can read req.params.id for the parent conversation.
const router = Router({ mergeParams: true });

router.post('/', sendMessage);
router.get('/', getMessages);

export default router;
