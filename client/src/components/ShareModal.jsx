import { useState } from "react";
import Modal from "./Modal";

export default function ShareModal({ doc, onClose, onConfirm }) {
  const [email, setEmail] = useState("");
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim()) {
      setError("Enter an email address.");
      return;
    }
    setSharing(true);
    setError("");
    setSuccess(null);
    try {
      const result = await onConfirm(email.trim());
      setSuccess(result.sharedWith);
      setEmail("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSharing(false);
    }
  }

  return (
    <Modal title={`Share "${doc.title}"`} onClose={onClose}>
      <p className="mb-4 text-sm text-ink-soft">
        Invite someone by their account email. They'll be able to view and edit this document.
      </p>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          autoFocus
          type="email"
          className="input"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="submit" className="btn btn-primary shrink-0" disabled={sharing}>
          {sharing ? "Sharing..." : "Share"}
        </button>
      </form>
      {error && <p className="mt-3 text-xs text-danger">{error}</p>}
      {success && (
        <p className="mt-3 rounded-lg bg-success-soft px-3 py-2 text-xs font-medium text-success">
          Shared with {success.name} ({success.email})
        </p>
      )}
      <div className="mt-5 flex justify-end">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Done
        </button>
      </div>
    </Modal>
  );
}
