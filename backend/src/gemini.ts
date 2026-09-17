import { GoogleGenAI } from '@google/genai';
import { env } from './config.js';

export const gemini = new GoogleGenAI({
  apiKey: env.googleApiKey(),
});

export const GEMINI_CHAT_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_EMBEDDING_MODEL = 'gemini-embedding-001';