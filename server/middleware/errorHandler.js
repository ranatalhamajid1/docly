/**
 * Centralized error handler. Controllers call next(err) or throw inside
 * async handlers wrapped with asyncHandler, and this formats a consistent
 * JSON error response.
 */
export function errorHandler(err, req, res, next) {
  console.error(err);

  const status = err.status || 500;
  const message = err.message || "Something went wrong on the server.";

  res.status(status).json({ error: message });
}

export function notFoundHandler(req, res) {
  res.status(404).json({ error: "Route not found." });
}

/**
 * Wraps an async route handler so rejected promises are forwarded to the
 * centralized error handler instead of crashing the process.
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
