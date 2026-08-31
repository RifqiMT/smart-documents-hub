import * as SecureStore from "expo-secure-store";

/** Mobile HTTP client for the same FastAPI contract as the web console. Field meanings: docs/VARIABLES.md. There is no register helper; operators sign in after creating an account on the web or via POST /auth/register. */

export const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:8000";
const TOKEN_KEY = "sdh_token";

export type Document = {
  id: string;
  filename: string;
  original_filename: string;
  mime_type: string;
  extension: string;
  size_bytes: number;
  kind: string;
  page_count?: number | null;
  has_ocr: boolean;
  ocr_category?: string | null;
  created_at: string;
};

export type Job = {
  id: string;
  type: string;
  status: string;
  output_document_id?: string | null;
  error_message?: string | null;
};

export type OcrResult = {
  id: string;
  document_id: string;
  raw_text: string;
  language: string;
  confidence: number;
  word_count: number;
  category: string;
  category_confidence: number;
  category_scores?: Record<string, number>;
  fields: Record<string, unknown>;
  extracted?: Record<string, unknown>;
  completeness: number;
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
  kind: string;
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
    by_topic: { topic: string; score: number; attempts: number; correct: number; total: number; mastered: boolean }[];
    weak_topics: string[];
    complete: boolean;
  };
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
    avg_word_count?: number;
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

export async function getToken() {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function setToken(token: string) {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

async function clearToken() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

/** End the signed-in session on this device by dropping the stored bearer token. */
export async function logout() {
  await clearToken();
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = await getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    throw new Error(typeof data?.detail === "string" ? data.detail : `Request failed (${res.status})`);
  }
  return data as T;
}

async function enqueue(path: string, body: unknown): Promise<Job> {
  let job = await request<Job>(path, { method: "POST", body: JSON.stringify(body) });
  for (let attempt = 0; attempt < 90; attempt += 1) {
    if (job.status === "completed" || job.status === "failed") return job;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    job = await request<Job>(`/jobs/${job.id}`);
  }
  throw new Error("Timed out waiting for the job to finish");
}

export const api = {
  login: (email: string, password: string) =>
    request<{ access_token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<{ name: string; email: string; created_at?: string; groq_configured?: boolean }>("/auth/me"),
  updateProfile: (body: { name: string }) =>
    request<{ name: string; email: string; created_at?: string; groq_configured?: boolean }>("/auth/me", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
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
  documentText: (id: string) =>
    request<{ document_id: string; text: string; available: boolean }>(`/documents/${id}/text`),
  upload: async (uri: string, name: string, mime: string) => {
    const form = new FormData();
    form.append("files", { uri, name, type: mime } as unknown as Blob);
    return request<Document[]>("/documents/upload", { method: "POST", body: form });
  },
  convert: (document_ids: string[], target = "pdf") =>
    enqueue("/jobs/convert", { document_ids, target }),
  merge: (document_ids: string[]) => enqueue("/jobs/merge", { document_ids }),
  ocr: (document_id: string) => enqueue("/jobs/ocr", { document_id }),
  ocrResult: (id: string) => request<OcrResult>(`/ocr/${id}`),
  stats: (scope: StatsScope = "existing") =>
    request<StatsOverview>(`/stats/overview?scope=${encodeURIComponent(scope)}`),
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
