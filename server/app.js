import express from "express";
import cors from "cors";
import authRoutes from "./routes/authRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "5mb" }));

  app.get("/health", (req, res) => res.json({ status: "ok" }));

  app.use("/", authRoutes);
  app.use("/api", authRoutes);

  app.use("/documents", documentRoutes);
  app.use("/api/documents", documentRoutes);

  app.use("/upload", uploadRoutes);
  app.use("/api/upload", uploadRoutes);

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
