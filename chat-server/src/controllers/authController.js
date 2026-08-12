import { z } from 'zod';
import argon2 from 'argon2';

import { User } from '../models/User.js';
import signAccessToken from '../utils/tokens.js';

const registerSchema = z.object({
    email: z.string().email(),
    username: z.string().min(3).max(30).trim(),
    password: z.string().min(8).max(72),
    displayName: z.string().max(50).trim().optional(),
});

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
});

export async function register(req, res) {
    const { email, username, password, displayName } = registerSchema.parse(req.body);
    const passwordHash = await argon2.hash(password);

    let user;
    try {
        user = await User.create({ email, username, passwordHash, displayName });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ error: 'Email or username already in use' });
        }
        throw err;
    }

    const accessToken = signAccessToken(user);
    res.status(201).json({ user, accessToken });
}

export async function login(req, res) {
    const { email, password } = loginSchema.parse(req.body);

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    const accessToken = signAccessToken(user);
    res.json({ user, accessToken });
}
