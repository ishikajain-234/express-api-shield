import 'express';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      user?: {
        id?: string;
        role?: string;
        roles?: string[];
        [key: string]: unknown;
      };
    }
  }
}

export {};
