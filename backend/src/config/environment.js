import 'dotenv/config';
import { signingSecret } from './policy.js';

export const jwtSecret = signingSecret(process.env);
