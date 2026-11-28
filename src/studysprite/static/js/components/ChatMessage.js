/* Reusable single chat message turn component */

import { renderMarkdown } from "../markdown.js";

export function ChatMessage({ role, text, pending = false }) {
  const turn = document.createElement("article");
  turn.className =
    role === "user"
      ? "ss-turn ss-turn-user message-enter"
      : "ss-turn ss-turn-assistant message-enter";

  const label = document.createElement("div");
  label.className = "ss-chat-role";
  label.textContent = role === "user" ? "You" : "StudySprite";
  turn.appendChild(label);

  if (pending) {
    const line = document.createElement("div");
    line.className = "ss-status-line";
    line.textContent = "Thinking...";
    turn.appendChild(line);
  } else {
    const body = document.createElement("div");
    body.className = "ss-prose";
    body.innerHTML = renderMarkdown(text);
    turn.appendChild(body);
  }

  return turn;
}
