import fs from "fs";
import path from "path";
import db from "../database/db.js";
import { ApiError, asyncHandler } from "../middleware/errorHandler.js";
import { textToTiptap } from "../utils/textToTiptap.js";

export const uploadFile = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, "No file was uploaded, or the file type is unsupported.");
  }

  const filePath = req.file.path;
  const rawText = fs.readFileSync(filePath, "utf-8");
  const contentJson = textToTiptap(rawText);

  const title = path.parse(req.file.originalname).name || "Imported Document";

  const result = db
    .prepare("INSERT INTO documents (title, content_json, owner_id) VALUES (?, ?, ?)")
    .run(title, JSON.stringify(contentJson), req.user.id);

  // Clean up the temp file on disk now that its content lives in the DB.
  fs.unlink(filePath, () => {});

  const doc = db.prepare("SELECT * FROM documents WHERE id = ?").get(result.lastInsertRowid);

  res.status(201).json({
    id: doc.id,
    title: doc.title,
    ownerId: doc.owner_id,
    ownerName: req.user.name,
    contentJson: JSON.parse(doc.content_json),
    createdAt: doc.created_at,
    updatedAt: doc.updated_at,
  });
});
