// DB connection


import mongoose from 'mongoose';
import {env} from './env.js';

export async function connectDB(){
    mongoose.set('strictQuery',true);

    await mongoose.connect(env.MONGO_URI,{
        serverSelectionTimeoutMS:5000,
        maxPoolSize:20
    })

    console.log("MongoDB Connected")
}