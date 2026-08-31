/** HTTP client for the Smart Documents Hub API. Field meanings: docs/VARIABLES.md. Contract: docs/API.md. */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const TOKEN_KEY = "sdh_token";

export type User = {
  id: string;
  email: string;
  name: string;
  created_at: string;
  groq_configured?: boolean;
};

type GroqModelOption = {
  id: string;
  label: string;
  note?: string;
};

export type GroqSettings = {
  configured: boolean;
  hint?: string | null;
  model: string;
  models: string[];
  choices?: GroqModelOption[];
};

export type DocumentSummary = {
  document_id: string;
  summary: string;
  model: string;
  updated_at?: string | null;
};

export type ChatMessage = {
  id: string;
  role: string;
  content: string;
  created_at: string;
};

export type QuizQuestion = {
  id: string;
  kind: "multiple_choice" | "short_answer" | string;
  prompt: string;
  choices: string[];
  topic: string;
  times_attempted: number;
  times_correct: number;
  last_correct: boolean | null;
  last_answer: string | null;
  revealed: boolean;
  answer: string | null;
  explanation: string | null;
};

type QuizTopicMastery = {
  topic: string;
  score: number;
  attempts: number;
  correct: number;
  total: number;
  mastered: boolean;
};

export type DocumentQuiz = {
  document_id: string;
  model: string;
  topics: string[];
  questions: QuizQuestion[];
  mastery: {
    answered: number;
    total: number;
    correct_last: number;
    overall: number;
    by_topic: QuizTopicMastery[];
    weak_topics: string[];
    complete: boolean;
  };
  updated_at?: string | null;
};

export type Document = {
  id: string;
  filename: string;
  original_filename: string;
  mime_type: string;
  extension: string;
  size_bytes: number;
  kind: string;
  page_count: number | null;
  created_at: string;
  has_ocr: boolean;
  ocr_category?: string | null;
};

export type Job = {
  id: string;
  type: "convert" | "merge" | "ocr";
  status: "queued" | "processing" | "completed" | "failed";
  input_document_ids: string[];
  output_document_id?: string | null;
  ocr_result_id?: string | null;
  error_message?: string | null;
  meta: Record<string, unknown>;
  duration_ms?: number | null;
  created_at: string;
};

export type OcrResult = {
  id: string;
  document_id: string;
  raw_text: string;
  language: string;
  confidence: number;
  word_count: number;
  char_count: number;
  page_count: number;
  category: string;
  category_confidence: number;
  category_scores: Record<string, number>;
  fields: Record<string, unknown>;
  entities: { type: string; value: string; label: string }[];
  extracted?: Record<string, unknown>;
  completeness: number;
  created_at: string;
};

export type StatsScope = "existing" | "deleted" | "all";

export type StatsOverview = {
  scope: StatsScope;
  scope_counts: {
    existing: number;
    deleted: number;
    all: number;
  };
  total_documents: number;
  total_pdfs: number;
  total_ocr_jobs: number;
  total_storage_bytes: number;
  avg_ocr_confidence: number;
  avg_completeness: number;
  avg_processing_ms: number;
  languages: Record<string, number>;
  file_types: Record<string, number>;
  categories: {
    category: string;
    count: number;
    avg_confidence: number;
    avg_completeness: number;
    avg_word_count: number;
  }[];
  timeline: {
    date: string;
    uploads: number;
    conversions: number;
    merges: number;
    ocr_jobs: number;
  }[];
  top_fields: { field: string; count: number }[];
  confidence_buckets: Record<string, number>;
  jobs: {
    total: number;
    convert: number;
    merge: number;
    ocr: number;
    completed: number;
    failed: number;
    queued: number;
    processing: number;
    success_rate: number;
    avg_convert_ms: number;
    avg_merge_ms: number;
    avg_ocr_ms: number;
  };
  library: {
    with_ocr: number;
    ocr_coverage: number;
    avg_size_bytes: number;
    total_pages: number;
    kinds: Record<string, number>;
  };
  ocr_volume: {
    total_words: number;
    total_chars: number;
    avg_words: number;
    avg_pages: number;
    avg_category_confidence: number;
  };
  engagement: {
    documents_with_brief: number;
    documents_with_chat: number;
    documents_with_quiz: number;
    chat_messages: number;
  };
  top_entity_types: { type: string; count: number }[];
};

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

/** End the signed-in session on this device by dropping the stored bearer token. */
export function logout() {
  clearToken();
}

export const PROFILE_UPDATED_EVENT = "sdh-profile-updated";

export function emitProfileUpdated(user: User) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(PROFILE_UPDATED_EVENT, { detail: user }));
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const detail = data?.detail;
    throw new Error(typeof detail === "string" ? detail : `Request failed (${res.status})`);
  }
  return data as T;
}

async function enqueue(path: string, body: unknown): Promise<Job> {
  const job = await request<Job>(path, { method: "POST", body: JSON.stringify(body) });
  for (let attempt = 0; attempt < 90; attempt += 1) {
    if (job.status === "completed" || job.status === "failed") return job;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const latest = await request<Job>(`/jobs/${job.id}`);
    if (latest.status === "completed" || latest.status === "failed") return latest;
  }
  throw new Error("Timed out waiting for the job to finish");
}

export const api = {
  register: (body: { email: string; password: string; name: string }) =>
    request<{ access_token: string }>("/auth/register", { method: "POST", body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    request<{ access_token: string }>("/auth/login", { method: "POST", body: JSON.stringify(body) }),
  me: () => request<User>("/auth/me"),
  updateProfile: (body: { name: string }) =>
    request<User>("/auth/me", { method: "PATCH", body: JSON.stringify(body) }),
  changePassword: (body: { current_password: string; new_password: string }) =>
    request<void>("/auth/password", { method: "POST", body: JSON.stringify(body) }),
  documents: () => request<Document[]>("/documents"),
  document: (id: string) => request<Document>(`/documents/${id}`),
  deleteDocument: (id: string) => request<void>(`/documents/${id}`, { method: "DELETE" }),
  deleteDocuments: (document_ids: string[]) =>
    request<{ deleted: number }>("/documents/bulk-delete", {
      method: "POST",
      body: JSON.stringify({ document_ids }),
    }),
  upload: async (files: File[]) => {
    const form = new FormData();
    files.forEach((file) => form.append("files", file));
    return request<Document[]>("/documents/upload", { method: "POST", body: form });
  },
  convert: (document_ids: string[], filename?: string, target?: string) =>
    enqueue("/jobs/convert", { document_ids, filename, target: target || "pdf" }),
  merge: (document_ids: string[], filename?: string) =>
    enqueue("/jobs/merge", { document_ids, filename }),
  ocr: (document_id: string) => enqueue("/jobs/ocr", { document_id }),
  jobs: () => request<Job[]>("/jobs"),
  ocrResult: (documentId: string) => request<OcrResult>(`/ocr/${documentId}`),
  ocrJsonUrl: (documentId: string) => `${API_URL}/ocr/${documentId}/json`,
  stats: (scope: StatsScope = "existing") =>
    request<StatsOverview>(`/stats/overview?scope=${encodeURIComponent(scope)}`),
  downloadUrl: (id: string) => `${API_URL}/documents/${id}/download`,
  viewUrl: (id: string) => `${API_URL}/documents/${id}/view`,
  previewUrl: (id: string) => `${API_URL}/documents/${id}/preview`,
  previewPdfUrl: (id: string) => `${API_URL}/documents/${id}/preview-pdf`,
  documentText: (id: string) => request<{ document_id: string; text: string; available: boolean }>(`/documents/${id}/text`),
  groqSettings: () => request<GroqSettings>("/settings/groq"),
  saveGroqSettings: (body: { api_key?: string; model?: string }) =>
    request<GroqSettings>("/settings/groq", { method: "PUT", body: JSON.stringify(body) }),
  clearGroqSettings: () => request<GroqSettings>("/settings/groq", { method: "DELETE" }),
  documentSummary: (id: string) => request<DocumentSummary>(`/documents/${id}/summary`),
  createDocumentSummary: (id: string) =>
    request<DocumentSummary>(`/documents/${id}/summary`, { method: "POST" }),
  documentChat: (id: string) => request<ChatMessage[]>(`/documents/${id}/chat`),
  askDocument: (id: string, question: string) =>
    request<{ answer: string; model: string; messages: ChatMessage[] }>(`/documents/${id}/chat`, {
      method: "POST",
      body: JSON.stringify({ question }),
    }),
  documentQuiz: (id: string) => request<DocumentQuiz>(`/documents/${id}/quiz`),
  createDocumentQuiz: (id: string, body?: { count?: number; focus_topics?: string[] }) =>
    request<DocumentQuiz>(`/documents/${id}/quiz`, {
      method: "POST",
      body: JSON.stringify(body || { count: 8 }),
    }),
  answerDocumentQuiz: (id: string, question_id: string, answer: string) =>
    request<DocumentQuiz>(`/documents/${id}/quiz/answers`, {
      method: "POST",
      body: JSON.stringify({ question_id, answer }),
    }),
  resetDocumentQuiz: (id: string) =>
    request<DocumentQuiz>(`/documents/${id}/quiz/reset`, { method: "POST" }),
};

export async function downloadExtractedJson(documentId: string, filename: string) {
  const token = getToken();
  const res = await fetch(api.ocrJsonUrl(documentId), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error("JSON export failed");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".json") ? filename : `${filename.replace(/\.[^.]+$/, "")}.extracted.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadDocument(id: string, filename: string) {
  const token = getToken();
  const res = await fetch(api.downloadUrl(id), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error("Download failed");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function fetchDocumentFile(id: string): Promise<{ blob: Blob; contentType: string; url: string }> {
  return fetchDocumentBlob(api.viewUrl(id));
}

export async function fetchDocumentPreview(id: string): Promise<{ blob: Blob; contentType: string; url: string }> {
  return fetchDocumentBlob(api.previewUrl(id));
}

export async function fetchDocumentPreviewPdf(id: string): Promise<{ blob: Blob; contentType: string; url: string }> {
  return fetchDocumentBlob(api.previewPdfUrl(id));
}

async function fetchDocumentBlob(url: string): Promise<{ blob: Blob; contentType: string; url: string }> {
  const token = getToken();
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error("Could not open the file");
  const raw = await res.blob();
  const contentType = (res.headers.get("content-type") || raw.type || "application/octet-stream").split(";")[0];
  const blob = raw.type === contentType ? raw : new Blob([raw], { type: contentType });
  return { blob, contentType, url: URL.createObjectURL(blob) };
}
