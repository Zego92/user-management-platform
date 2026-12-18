import type { Request } from 'express';
import type { Session, User } from '../generated/prisma/client.js';

export interface AuthContext {
  user: User;
  session: Session;
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthContext;
}
