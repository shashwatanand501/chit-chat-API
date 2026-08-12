import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export default function signAccessToken(user) {
    return jwt.sign(
        { sub: user.id.toString(), username: user.username },
        env.JWT_ACCESS_SECRET,
        { expiresIn: env.JWT_ACCESS_TTL }
    )
}

export function verifyAccessToken(token){
    console.log('Verifying token:', token);
    return jwt.verify(token,env.JWT_ACCESS_SECRET);
}