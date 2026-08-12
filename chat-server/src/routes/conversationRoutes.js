import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { openDm, listConversations, markRead } from '../controllers/conversationController.js';
import messageRoutes from '../routes/messageRoutes.js';
import { messageLimiter } from '../middleware/rateLimiters.js';

const router = Router();

router.use(requireAuth);

router.post('/', openDm);
router.get('/', listConversations);
router.patch('/:id/read', markRead);
router.use('/:id/messages', messageLimiter, messageRoutes);

export default router;