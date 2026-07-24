import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import Header from "../components/Header";
import Spinner from "../components/Spinner";
import EmptyState from "../components/EmptyState";
import DocumentCard from "../components/DocumentCard";
import RenameModal from "../components/RenameModal";
import ShareModal from "../components/ShareModal";
import ConfirmDialog from "../components/ConfirmDialog";
import UploadButton from "../components/UploadButton";
import {
  fetchDocuments,
  createDocument,
  renameDocument,
  deleteDocument,
  shareDocument,
} from "../services/documentService";

export default function Dashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [owned, setOwned] = useState([]);
  const [shared, setShared] = useState([]);
  const [creating, setCreating] = useState(false);

  const [renameTarget, setRenameTarget] = useState(null);
  const [shareTarget, setShareTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchDocuments();
      setOwned(data.owned);
      setShared(data.shared);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate() {
    setCreating(true);
    try {
      const doc = await createDocument();
      navigate(`/documents/${doc.id}`);
    } catch (err) {
      toast.error(err.message);
      setCreating(false);
    }
  }

  async function handleRename(newTitle) {
    await renameDocument(renameTarget.id, newTitle);
    toast.success("Document renamed");
    setRenameTarget(null);
    load();
  }

  async function handleShare(email) {
    const result = await shareDocument(shareTarget.id, email);
    load();
    return result;
  }

  async function handleDelete() {
    try {
      await deleteDocument(deleteTarget.id);
      toast.success("Document deleted");
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  }

  const hasAnyDocs = owned.length > 0 || shared.length > 0;

  return (
    <div className="min-h-screen bg-canvas">
      <Header
        right={
          <div className="flex items-center gap-2">
            <UploadButton onUploaded={(doc) => navigate(`/documents/${doc.id}`)} />
            <button className="btn btn-primary" onClick={handleCreate} disabled={creating}>
              <PlusIcon />
              {creating ? "Creating..." : "New document"}
            </button>
          </div>
        }
      />

      <main className="mx-auto max-w-6xl px-5 py-8">
        {loading ? (
          <div className="flex justify-center py-24">
            <Spinner label="Loading your documents..." />
          </div>
        ) : !hasAnyDocs ? (
          <EmptyState
            icon={<DocIcon />}
            title="No documents yet"
            description="Create your first document, or import an existing .txt or .md file to get started."
            action={
              <button className="btn btn-primary" onClick={handleCreate}>
                <PlusIcon /> New document
              </button>
            }
          />
        ) : (
          <div className="space-y-10">
            <section>
              <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-wide text-ink-soft">
                Owned by you
              </h2>
              {owned.length === 0 ? (
                <p className="text-sm text-ink-faint">You don't own any documents yet.</p>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  {owned.map((doc) => (
                    <DocumentCard
                      key={doc.id}
                      doc={doc}
                      isOwner
                      onRename={setRenameTarget}
                      onShare={setShareTarget}
                      onDelete={setDeleteTarget}
                    />
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-wide text-ink-soft">
                Shared with you
              </h2>
              {shared.length === 0 ? (
                <p className="text-sm text-ink-faint">Nothing has been shared with you yet.</p>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  {shared.map((doc) => (
                    <DocumentCard key={doc.id} doc={doc} isOwner={false} />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {renameTarget && (
        <RenameModal
          doc={renameTarget}
          onClose={() => setRenameTarget(null)}
          onConfirm={handleRename}
        />
      )}
      {shareTarget && (
        <ShareModal doc={shareTarget} onClose={() => setShareTarget(null)} onConfirm={handleShare} />
      )}
      {deleteTarget && (
        <ConfirmDialog
          title="Delete document"
          message={`"${deleteTarget.title}" will be permanently deleted. This can't be undone.`}
          confirmLabel="Delete"
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}

function PlusIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M10 4v12M4 10h12" strokeLinecap="round" />
    </svg>
  );
}

function DocIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M5 3h7l3 3v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" strokeLinejoin="round" />
      <path d="M7 9h6M7 12h6M7 15h3" strokeLinecap="round" />
    </svg>
  );
}
