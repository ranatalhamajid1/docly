import { api } from "./api";

export async function fetchDocuments() {
  const { data } = await api.get("/documents");
  return data; // { owned: [], shared: [] }
}

export async function fetchDocument(id) {
  const { data } = await api.get(`/documents/${id}`);
  return data;
}

export async function createDocument(title = "Untitled Document") {
  const { data } = await api.post("/documents", { title });
  return data;
}

export async function renameDocument(id, title) {
  const { data } = await api.put(`/documents/${id}`, { title });
  return data;
}

export async function saveDocument(id, { title, contentJson }) {
  const payload = {};
  if (title !== undefined) payload.title = title;
  if (contentJson !== undefined) payload.contentJson = contentJson;
  const { data } = await api.put(`/documents/${id}`, payload);
  return data;
}

export async function deleteDocument(id) {
  const { data } = await api.delete(`/documents/${id}`);
  return data;
}

export async function shareDocument(id, email) {
  const { data } = await api.post(`/documents/${id}/share`, { email });
  return data;
}

export async function uploadDocument(file) {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post("/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}
