import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { admin } from 'better-auth/plugins';
import { getDB, getMongoClient } from './db.js';
import { env } from './env.js';
import { ac, roles } from './permissions.js';

export const USER_ROLES = ['customer', 'operator', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

const createAuthInstance = () => {
  const db = getDB();
  const client = getMongoClient();

  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    basePath: '/api/auth',
    trustedOrigins: [env.CLIENT_URL],
    database: mongodbAdapter(db, { client }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    
    session: {
      // 7 days session lifetime, refreshed daily on active requests
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
    user: {
      additionalFields: {
        phone: {
          type: 'string',
          required: true,
          input: true,
        },
      },
    },
    plugins: [
      admin({
        ac,
        roles,
        // Public sign-ups always receive the customer role.
        // The admin plugin keeps `role` server-owned (input: false).
        defaultRole: 'customer',
        adminRoles: ['admin'],
      }),
    ],
advanced: {
  useSecureCookies: env.NODE_ENV === 'production',
  defaultCookieAttributes: {
    sameSite: 'none',
    secure: true,
  },
},
  });
};

type AuthInstance = ReturnType<typeof createAuthInstance>;

let authInstance: AuthInstance | null = null;

export const initAuth = (): AuthInstance => {
  if (!authInstance) {
    authInstance = createAuthInstance();
  }
  return authInstance;
};

export const getAuth = (): AuthInstance => {
  if (!authInstance) {
    throw new Error('Auth not initialized. Call initAuth() after connectDB().');
  }
  return authInstance;
};
