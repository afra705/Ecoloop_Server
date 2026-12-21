import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { admin } from 'better-auth/plugins';
import { getDB, getMongoClient } from './db.js';
import { env } from './env.js';
import { ac, roles } from './permissions.js';

export const USER_ROLES = ['customer', 'operator', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const getTrustedOrigins = (): string[] => {
  const clientOrigins = env.CLIENT_URL.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return Array.from(
    new Set([
      ...clientOrigins,
      ...(env.BETTER_AUTH_URL ? [env.BETTER_AUTH_URL] : []),
    ])
  );
};

const createAuthInstance = () => {
  const db = getDB();
  const client = getMongoClient();
  const isHttps =
    env.NODE_ENV === 'production' ||
    env.BETTER_AUTH_URL.startsWith('https://');

  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    basePath: '/api/auth',
    trustedOrigins: getTrustedOrigins(),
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
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const trimmedName =
              typeof user.name === 'string' ? user.name.trim() : '';
            if (trimmedName.length < 2 || trimmedName.length > 80) {
              throw new APIError('BAD_REQUEST', {
                message: 'Full name must be between 2 and 80 characters.',
              });
            }

            const rawPhone = (user as { phone?: unknown }).phone;
            const trimmedPhone =
              typeof rawPhone === 'string' ? rawPhone.trim() : '';
            const digitCount = trimmedPhone.replace(/\D/g, '').length;
            if (
              !/^[0-9+\-\s()]{6,20}$/.test(trimmedPhone) ||
              digitCount < 7 ||
              digitCount > 15
            ) {
              throw new APIError('BAD_REQUEST', {
                message: 'Please enter a valid phone number (7–15 digits).',
              });
            }

            return {
              data: {
                ...user,
                name: trimmedName,
                phone: trimmedPhone,
              },
            };
          },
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
      useSecureCookies: isHttps,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: isHttps ? 'none' : 'lax',
        secure: isHttps,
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
