/* Reusable single chat message turn component with living mascot & Thinking micro-animation */

const V = new URL(import.meta.url).search;
const [{ renderMarkdown }, { StudySpriteMascot }] = await Promise.all([
  import(`../markdown.js${V}`),
  import(`./StudySpriteMascot.js${V}`),
]);

export function ChatMessage({ role, text, pending = false, streaming = false }) {
  const turn = document.createElement("article");
  turn.className =
    role === "user"
      ? "ss-turn ss-turn-user message-enter"
      : "ss-turn ss-turn-assistant message-enter";

  const label = document.createElement("div");
  label.className = "ss-chat-role";

  if (role === "assistant") {
    const mascotState = pending ? "thinking" : streaming ? "talking" : "idle";
    label.appendChild(StudySpriteMascot({ state: mascotState, size: 38 }));
    const name = document.createElement("span");
    name.textContent = "StudySprite";
    label.appendChild(name);
  } else {
    label.textContent = "You";
  }
  turn.appendChild(label);

  const body = document.createElement("div");
  body.className = streaming ? "ss-prose ss-streaming-body" : "ss-prose";
  if (pending) {
    body.innerHTML =
      `<span class="ss-thinking-text">Thinking` +
      `<span class="ss-thinking-dots"><span>.</span><span>.</span><span>.</span></span>` +
      `</span>`;
  } else {
    body.innerHTML = renderMarkdown(text);
  }
  turn.appendChild(body);

  return turn;
}
