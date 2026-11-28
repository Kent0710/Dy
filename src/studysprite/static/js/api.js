/* Typed API client for StudySprite Starlette backend */

async function request(path, options = {}) {
  const resp = await fetch(path, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `Request failed (${resp.status})`);
  }
  return data;
}

export const api = {
  getStatus: () => request("/api/status"),
  getTriage: () => request("/api/triage"),
  syncCanvas: () => request("/api/sync", { method: "POST" }),
  scaffoldAssignment: (id, useLlm = true) =>
    request(`/api/scaffold/${id}?llm=${useLlm ? "1" : "0"}`, { method: "POST" }),
  getWorkspace: (courseSlug, assignmentSlug) =>
    request(`/api/workspace/${encodeURIComponent(courseSlug)}/${encodeURIComponent(assignmentSlug)}`),
  saveNotes: (courseSlug, assignmentSlug, notesMd) =>
    request(
      `/api/workspace/${encodeURIComponent(courseSlug)}/${encodeURIComponent(assignmentSlug)}/notes`,
      {
        method: "PUT",
        body: JSON.stringify({ notes_md: notesMd }),
      }
    ),
  chat: (message, history = []) =>
    request("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message, history }),
    }),
};
