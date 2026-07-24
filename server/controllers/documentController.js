import db from "../database/db.js";
import { ApiError, asyncHandler } from "../middleware/errorHandler.js";

const EMPTY_DOC = JSON.stringify({ type: "doc", content: [{ type: "paragraph" }] });

function getShareRecord(documentId, userId) {
  return db
    .prepare("SELECT * FROM shares WHERE document_id = ? AND user_id = ?")
    .get(documentId, userId);
}

function getDocumentOr404(id) {
  const doc = db.prepare("SELECT * FROM documents WHERE id = ?").get(id);
  if (!doc) {
    throw new ApiError(404, "Document not found.");
  }
  return doc;
}

/** Ensures the requesting user can view the document (owner or shared). */
function assertCanView(doc, userId) {
  if (doc.owner_id === Number(userId)) return;
  const share = getShareRecord(doc.id, userId);
  if (!share) {
    throw new ApiError(403, "You do not have access to this document.");
  }
}

/** Ensures the requesting user can edit the document (owner or shared with edit permission). */
function assertCanEdit(doc, userId) {
  if (doc.owner_id === Number(userId)) return;
  const share = getShareRecord(doc.id, userId);
  if (!share || share.permission !== "edit") {
    throw new ApiError(403, "You do not have permission to edit this document.");
  }
}

function assertIsOwner(doc, userId) {
  if (doc.owner_id !== Number(userId)) {
    throw new ApiError(403, "Only the document owner can perform this action.");
  }
}

function serializeDocument(doc, ownerName) {
  return {
    id: doc.id,
    title: doc.title,
    ownerId: doc.owner_id,
    ownerName,
    createdAt: doc.created_at,
    updatedAt: doc.updated_at,
  };
}

export const listDocuments = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const owned = db
    .prepare(
      `SELECT d.*, u.name as owner_name FROM documents d
       JOIN users u ON u.id = d.owner_id
       WHERE d.owner_id = ?
       ORDER BY d.updated_at DESC`
    )
    .all(userId);

  const shared = db
    .prepare(
      `SELECT d.*, u.name as owner_name, s.permission FROM documents d
       JOIN shares s ON s.document_id = d.id
       JOIN users u ON u.id = d.owner_id
       WHERE s.user_id = ?
       ORDER BY d.updated_at DESC`
    )
    .all(userId);

  res.json({
    owned: owned.map((d) => serializeDocument(d, d.owner_name)),
    shared: shared.map((d) => ({ ...serializeDocument(d, d.owner_name), permission: d.permission })),
  });
});

export const createDocument = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const rawTitle = req.body?.title;
  const contentJson = req.body?.contentJson ? JSON.stringify(req.body.contentJson) : EMPTY_DOC;

  // Title is optional on create (the "New document" button sends none, and
  // gets a sensible default) but if the caller explicitly sends one, it
  // can't be blank.
  if (rawTitle !== undefined && !rawTitle.trim()) {
    throw new ApiError(400, "Title cannot be empty.");
  }

  const title = rawTitle?.trim() || "Untitled Document";

  const result = db
    .prepare("INSERT INTO documents (title, content_json, owner_id) VALUES (?, ?, ?)")
    .run(title, contentJson, userId);

  const doc = getDocumentOr404(result.lastInsertRowid);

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

export const getDocument = asyncHandler(async (req, res) => {
  const doc = getDocumentOr404(req.params.id);
  assertCanView(doc, req.user.id);

  const owner = db.prepare("SELECT name FROM users WHERE id = ?").get(doc.owner_id);
  const share = doc.owner_id === req.user.id ? null : getShareRecord(doc.id, req.user.id);

  res.json({
    id: doc.id,
    title: doc.title,
    ownerId: doc.owner_id,
    ownerName: owner?.name,
    contentJson: JSON.parse(doc.content_json),
    createdAt: doc.created_at,
    updatedAt: doc.updated_at,
    isOwner: doc.owner_id === req.user.id,
    permission: doc.owner_id === req.user.id ? "edit" : share?.permission || "view",
  });
});

export const updateDocument = asyncHandler(async (req, res) => {
  const doc = getDocumentOr404(req.params.id);
  assertCanEdit(doc, req.user.id);

  const { title, contentJson } = req.body || {};

  if (title !== undefined && !title.trim()) {
    throw new ApiError(400, "Title cannot be empty.");
  }

  const newTitle = title !== undefined ? title.trim() : doc.title;
  const newContent = contentJson !== undefined ? JSON.stringify(contentJson) : doc.content_json;

  db.prepare(
    "UPDATE documents SET title = ?, content_json = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(newTitle, newContent, doc.id);

  const updated = getDocumentOr404(doc.id);

  res.json({
    id: updated.id,
    title: updated.title,
    updatedAt: updated.updated_at,
  });
});

export const deleteDocument = asyncHandler(async (req, res) => {
  const doc = getDocumentOr404(req.params.id);
  assertIsOwner(doc, req.user.id);

  db.prepare("DELETE FROM documents WHERE id = ?").run(doc.id);

  res.json({ success: true });
});

export const shareDocument = asyncHandler(async (req, res) => {
  const doc = getDocumentOr404(req.params.id);
  assertIsOwner(doc, req.user.id);

  const { email } = req.body || {};

  if (!email || !email.trim()) {
    throw new ApiError(400, "Email is required.");
  }

  const targetUser = db
    .prepare("SELECT id, name, email FROM users WHERE email = ?")
    .get(email.trim().toLowerCase());

  if (!targetUser) {
    throw new ApiError(404, "No user exists with that email.");
  }

  if (targetUser.id === req.user.id) {
    throw new ApiError(400, "You cannot share a document with yourself.");
  }

  const existingShare = getShareRecord(doc.id, targetUser.id);
  if (existingShare) {
    throw new ApiError(409, "This document is already shared with that user.");
  }

  db.prepare(
    "INSERT INTO shares (document_id, user_id, permission) VALUES (?, ?, 'edit')"
  ).run(doc.id, targetUser.id);

  res.status(201).json({
    success: true,
    sharedWith: { id: targetUser.id, name: targetUser.name, email: targetUser.email },
  });
});
