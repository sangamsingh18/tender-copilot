import mongoose from 'mongoose';
import { env } from './env.js';

export const dbState = { connected: false, lastError: null };

export async function connectDatabase() {
  if (!env.mongoUri) {
    dbState.lastError = 'MONGODB_URI is not set';
    console.warn('[db] MONGODB_URI is not set; running without database');
    return false;
  }
  try {
    await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 5000 });
    dbState.connected = true;
    dbState.lastError = null;
    console.log(`[db] connected to MongoDB (${mongoose.connection.name})`);
    return true;
  } catch (err) {
    dbState.connected = false;
    dbState.lastError = err.message;
    console.error(`[db] connection failed: ${err.message}`);
    return false;
  }
}

mongoose.connection.on('disconnected', () => {
  dbState.connected = false;
});
mongoose.connection.on('reconnected', () => {
  dbState.connected = true;
});
