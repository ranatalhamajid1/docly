import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { uploadDocument } from "../services/documentService";

const ACCEPTED = [".txt", ".md"];

export default function UploadButton({ onUploaded }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  function handlePick() {
    inputRef.current?.click();
  }

  async function handleChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const ext = `.${file.name.split(".").pop()?.toLowerCase()}`;
    if (!ACCEPTED.includes(ext)) {
      toast.error("Only .txt and .md files are supported.");
      return;
    }

    setUploading(true);
    try {
      const doc = await uploadDocument(file);
      toast.success(`Imported "${doc.title}"`);
      onUploaded?.(doc);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      <button className="btn btn-secondary" onClick={handlePick} disabled={uploading}>
        <UploadIcon />
        {uploading ? "Importing..." : "Import file"}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED.join(",")}
        className="hidden"
        onChange={handleChange}
      />
    </>
  );
}

function UploadIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M10 13V4M10 4 6.5 7.5M10 4l3.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 13.5v1a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-1" strokeLinecap="round" />
    </svg>
  );
}
