import type { RequestHandler } from "express";
import { HttpError } from "../../http/httpError.js";

const RATE_LIMIT = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60_000;
const CLEANUP_INTERVAL_MS = 60_000;

type ClientWindow = {
  count: number;
  expiresAt: number;
};

// This in-memory limit is process-local and is not shared across instances or restarts.
export function createEnquiryRateLimiter(now: () => number = Date.now): RequestHandler {
  const clientWindows = new Map<string, ClientWindow>();
  let lastCleanupAt = 0;

  return (request, _response, next) => {
    const currentTime = now();

    if (currentTime - lastCleanupAt >= CLEANUP_INTERVAL_MS) {
      for (const [ip, window] of clientWindows) {
        if (window.expiresAt <= currentTime) {
          clientWindows.delete(ip);
        }
      }
      lastCleanupAt = currentTime;
    }

    const ip = request.ip ?? request.socket.remoteAddress ?? "unknown";
    const clientWindow = clientWindows.get(ip);

    if (!clientWindow || clientWindow.expiresAt <= currentTime) {
      clientWindows.set(ip, {
        count: 1,
        expiresAt: currentTime + RATE_LIMIT_WINDOW_MS,
      });
      next();
      return;
    }

    if (clientWindow.count >= RATE_LIMIT) {
      next(new HttpError(429, "RATE_LIMITED", "Too many enquiries. Please try again later."));
      return;
    }

    clientWindow.count += 1;
    next();
  };
}
