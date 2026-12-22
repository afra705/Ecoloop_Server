import { NextFunction, Request, Response } from 'express';
import { Filter, ObjectId } from 'mongodb';
import { getAuth, USER_ROLES, UserRole } from '../config/auth.js';
import { getDB } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  user: AuthUser;
}

interface DbAuthUserDocument {
  _id: ObjectId | string;
  id?: string;
  name?: string;
  email?: string;
  phone?: string | null;
  role?: unknown;
  banned?: boolean | null;
  banExpires?: Date | string | null;
  blocked?: boolean | null;
  deletedAt?: Date | string | null;
}

const extractBearerToken = (req: Request): string | null => {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string') {
    return null;
  }

  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return null;
  }

  const token = match[1].trim();
  return token.length > 0 ? token : null;
};

const buildUserLookupFilter = (userId: string): Filter<DbAuthUserDocument> => {
  if (ObjectId.isValid(userId)) {
    return {
      $or: [{ _id: new ObjectId(userId) }, { _id: userId }, { id: userId }],
    };
  }

  return {
    $or: [{ _id: userId }, { id: userId }],
  };
};

const isUserDeactivated = (user: DbAuthUserDocument): boolean => {
  if (user.blocked) {
    return true;
  }

  if (!user.banned) {
    return false;
  }

  if (!user.banExpires) {
    return true;
  }

  const expiresAt = new Date(user.banExpires);
  return Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() > Date.now();
};

const normalizeDbRole = (role: unknown): UserRole => {
  return USER_ROLES.includes(role as UserRole)
    ? (role as UserRole)
    : 'customer';
};

export const requireAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      next(new ApiError(401, 'Authentication required. Missing Bearer token.'));
      return;
    }

    let subject: string | null = null;
    try {
      const verified = await getAuth().api.verifyJWT({
        body: { token },
      });

      const rawSub = verified?.payload?.sub;
      if (typeof rawSub === 'string' && rawSub.trim().length > 0) {
        subject = rawSub.trim();
      }
    } catch {
      subject = null;
    }

    if (!subject) {
      next(new ApiError(401, 'Invalid or expired authentication token.'));
      return;
    }

    const dbUser = await getDB()
      .collection<DbAuthUserDocument>('user')
      .findOne(buildUserLookupFilter(subject));

    if (!dbUser || dbUser.deletedAt) {
      next(new ApiError(401, 'Authenticated user account was not found.'));
      return;
    }

    if (isUserDeactivated(dbUser)) {
      next(
        new ApiError(
          403,
          'Your account has been deactivated. Please contact an administrator.'
        )
      );
      return;
    }

    const resolvedId =
      typeof dbUser._id === 'string' ? dbUser._id : dbUser._id.toHexString();

    const authenticatedReq = req as AuthenticatedRequest;
    authenticatedReq.user = {
      id: resolvedId,
      name: dbUser.name ?? '',
      email: dbUser.email ?? '',
      phone: dbUser.phone ?? null,
      // Always enforce the current MongoDB role rather than trusting token claims.
      role: normalizeDbRole(dbUser.role),
    };

    next();
  } catch (error) {
    next(error);
  }
};
