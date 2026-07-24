import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  listDocuments,
  createDocument,
  getDocument,
  updateDocument,
  deleteDocument,
  shareDocument,
} from "../controllers/documentController.js";

const router = Router();

router.use(requireAuth);

router.get("/", listDocuments);
router.post("/", createDocument);
router.get("/:id", getDocument);
router.put("/:id", updateDocument);
router.delete("/:id", deleteDocument);
router.post("/:id/share", shareDocument);

export default router;
