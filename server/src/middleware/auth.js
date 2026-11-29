import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const verifyToken = (token) => {
  try {
    return jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError('Invalid or expired authentication token', 401, 'UNAUTHORIZED');
  }
};

export const protect = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required. Provide a Bearer token.', 401, 'UNAUTHORIZED');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token is missing.', 401, 'UNAUTHORIZED');
  }

  const decoded = verifyToken(token);
  const user = await User.findById(decoded.sub).select('-passwordHash');

  if (!user) {
    throw new AppError('User belonging to this token no longer exists.', 401, 'UNAUTHORIZED');
  }

  req.user = user;
  next();
});

