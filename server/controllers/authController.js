import bcrypt from "bcryptjs";
import db from "../database/db.js";
import { ApiError, asyncHandler } from "../middleware/errorHandler.js";

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new ApiError(400, "Email and password are required.");
  }

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email.trim().toLowerCase());

  if (!user) {
    throw new ApiError(401, "Invalid email or password.");
  }

  const passwordMatches = bcrypt.compareSync(password, user.password);

  if (!passwordMatches) {
    throw new ApiError(401, "Invalid email or password.");
  }

  res.json({
    user: { id: user.id, name: user.name, email: user.email },
  });
});
