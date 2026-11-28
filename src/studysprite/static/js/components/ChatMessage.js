/* Reusable single chat message turn component */

const V = new URL(import.meta.url).search;
const { renderMarkdown } = await import(`../markdown.js${V}`);

export function ChatMessage({ role, text, pending = false, streaming = false }) {
  const turn = document.createElement("article");
  turn.className =
    role === "user"
      ? "ss-turn ss-turn-user message-enter"
      : "ss-turn ss-turn-assistant message-enter";

  const label = document.createElement("div");
  label.className = "ss-chat-role";
  label.textContent = role === "user" ? "You" : "StudySprite";
  turn.appendChild(label);

  const body = document.createElement("div");
  body.className = streaming ? "ss-prose ss-streaming-body" : "ss-prose";
  if (pending) {
    body.innerHTML = `<span class="ss-thinking-text">Thinking...</span>`;
  } else {
    body.innerHTML = renderMarkdown(text);
  }
  turn.appendChild(body);

  return turn;
}
