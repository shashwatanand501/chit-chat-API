import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
    email: {
        type: String, required: true, unique: true,
        lowercase: true, trim: true, index: true,
    },
    username: { type: String, required: true, unique: true, trim: true },
    passwordHash: { type: String, required: true, select: false },//select: false (Security Feature): Tells Mongoose never to return the passwordHash in queries by default (e.g., User.find() or User.findById()). To fetch it explicitly (such as during login password comparison), you must use .select('+passwordHash').
    displayName: String,
    lastSeenAt: Date,
}, { timestamps: true });

userSchema.set('toJSON', {
    transform: (doc, ret) => {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
    },
});

export const User = mongoose.model('User', userSchema);