import { createApp } from "./app.js";
import db from "./database/db.js";
import { execSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 4000;

// Auto-seed on first boot if the users table is empty, so the app works
// immediately after `npm install && npm run dev` with no extra steps.
function autoSeedIfEmpty() {
  const { count } = db.prepare("SELECT COUNT(*) as count FROM users").get();

  if (count === 0) {
    console.log("No users found, running seed script...");
    execSync("node database/seed.js", { cwd: __dirname, stdio: "inherit" });
  }
}

autoSeedIfEmpty();

const app = createApp();

app.listen(PORT, () => {
  console.log(`Collaborative Document Editor API running on http://localhost:${PORT}`);
});
