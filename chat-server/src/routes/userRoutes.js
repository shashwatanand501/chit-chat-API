import { Router } from "express";
import { searchUsers } from "../controllers/userController.js";
import {requireAuth} from '../middleware/auth.js'

const router = Router();

router.get('/search', requireAuth, searchUsers);0

export default router;