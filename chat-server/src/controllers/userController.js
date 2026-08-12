import { z } from 'zod'

import { User } from '../models/User.js';
//If someone sends garbage, Zod throws and your error handler returns 400 instead of the request reaching your database.
const searchSchema = z.object({
    q: z.string().min(1).max(30)
})

export async function searchUsers(req, res) {
    const { q } = searchSchema.parse(req.query);
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // You're about to use the user's text as a regular expression. Regex has special characters — *, +, (, ) — that mean "repeat this", "group this", and so on.
    // The problem: certain regex patterns take exponentially long to evaluate. If someone searches for (a+)+$, MongoDB can spin on it for minutes and lock up a CPU core. Send a few of those and your server stops responding to everyone. This attack has a name — ReDoS, regular expression denial of service.
    // That .replace() puts a backslash in front of every special character, which turns them into ordinary literal text. After it runs, (a+)+$ is just a harmless string to search for, not an instruction.

    const users = await User.find({
        username: { $regex: `^${escaped}`, $options: 'i' },
        _id: { $ne: req.user.id },
        /* $ne is MongoDB's "not equal" operator. Here it means: exclude the document whose _id matches the person doing the search. */
    })
        .select('username displayName')
        .limit(20)
        .lean();

    res.json({ users });
}
