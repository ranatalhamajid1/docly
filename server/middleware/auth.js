import db from "../database/db.js";

/**
 * Lightweight authentication middleware.
 *
 * This project uses a mocked auth scheme (no OAuth, no JWT refresh) as
 * specified in the assignment. After /login succeeds, the client stores
 * the returned user in localStorage and attaches the user's id on the
 * `x-user-id` header for subsequent requests. This middleware validates
 * that the id corresponds to a real, existing user before allowing the
 * request to proceed.
 */
export function requireAuth(req, res, next) {
  const userId = req.header("x-user-id");

  if (!userId) {
    return res.status(401).json({ error: "Authentication required." });
  }

  const user = db.prepare("SELECT id, name, email FROM users WHERE id = ?").get(userId);

  if (!user) {
    return res.status(401).json({ error: "Invalid or expired session. Please log in again." });
  }

  req.user = user;
  next();
}
