import { Request, Response, NextFunction } from "express";

// Extend Express Request to include userId
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

// Simple middleware to extract userId from Clerk token (if available)
// For now, we'll get userId from the frontend via headers
export async function clerkAuthMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    // Try to get userId from Authorization header
    // Frontend should send: Authorization: Bearer <clerk-session-token>
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      // In a real implementation, you would verify the Clerk token here
      // For now, we'll extract it from the header if needed
      // The frontend will send the Clerk user ID in a custom header
      const userId = req.headers['x-user-id'] as string;
      req.userId = userId || "anonymous";
    } else {
      // For development, allow anonymous access
      req.userId = "anonymous";
    }
    
    next();
  } catch (error) {
    // If there's an error, allow anonymous access for development
    req.userId = "anonymous";
    next();
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.userId || req.userId === "anonymous") {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}

