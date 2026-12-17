import { env } from './env.js';

/**
 * Better Auth configuration placeholder.
 * Will be initialized with the MongoDB adapter once the auth module is implemented.
 */
export const authConfig = {
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.CLIENT_URL],
};
