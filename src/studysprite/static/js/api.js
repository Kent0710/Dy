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
  getTriage: (includeSubmitted = true) =>
    request(`/api/triage?include_submitted=${includeSubmitted ? "1" : "0"}`),
  getModules: () => request("/api/modules"),
  setTaskStatus: (assignmentId, status) =>
    request(`/api/tasks/${assignmentId}/status`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    }),
  syncCanvas: () => request("/api/sync", { method: "POST" }),
  listChats: () => request("/api/chats"),
  getChat: (chatId) => request(`/api/chats/${encodeURIComponent(chatId)}`),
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
  chat: (message, history = [], chatId = null) =>
    request("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message, history, chat_id: chatId }),
    }),
  chatStream: async (message, history = [], chatId = null, onChunk, signal = undefined) => {
    const resp = await fetch("/api/chat/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history, chat_id: chatId }),
      signal,
    });
    if (!resp.ok || !resp.body) {
      const errData = await resp.json().catch(() => ({}));
      throw new Error(errData.error || `Request failed (${resp.status})`);
    }
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";

      for (const part of parts) {
        const line = part.trim();
        if (!line.startsWith("data:")) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        const evt = JSON.parse(jsonStr);
        if (evt.error) throw new Error(evt.error);
        if (evt.step && onChunk) {
          onChunk({ type: "step", step: evt.step, fullText });
        }
        if (evt.tools_used && onChunk) {
          onChunk({ type: "tools", tools: evt.tools_used, fullText });
        }
        if (evt.chunk) {
          fullText += evt.chunk;
          if (onChunk) onChunk({ type: "chunk", chunk: evt.chunk, fullText });
        }
      }
    }
    return fullText;
  },
};
