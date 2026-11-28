/* Reusable single chat message turn component */

const V = new URL(import.meta.url).search;
const [{ renderMarkdown }, { StudySpriteMascot }, { StudySpriteMascot3D }] = await Promise.all([
  import(`../markdown.js${V}`),
  import(`./StudySpriteMascot.js${V}`),
  import(`./StudySpriteMascot3D.js${V}`),
]);

export function ChatMessage({
  role,
  text,
  pending = false,
  streaming = false,
  use3d = false,
}) {
  const turn = document.createElement("article");
  turn.className =
    role === "user"
      ? "ss-turn ss-turn-user message-enter"
      : "ss-turn ss-turn-assistant message-enter";

  if (role === "assistant") {
    const header = document.createElement("div");
    header.className = "ss-chat-role";

    const mascotState = pending ? "thinking" : streaming ? "talking" : "idle";
    const mascotEl = use3d
      ? StudySpriteMascot3D({ state: mascotState, size: 54 })
      : StudySpriteMascot({ state: mascotState, size: 42 });
    header.appendChild(mascotEl);

    if (pending) {
      const thinking = document.createElement("span");
      thinking.className = "ss-thinking-text";
      thinking.innerHTML =
        `Thinking<span class="ss-thinking-dots"><span>.</span><span>.</span><span>.</span></span>`;
      header.appendChild(thinking);
    }

    turn.appendChild(header);
  } else {
    const label = document.createElement("div");
    label.className = "ss-chat-role";
    label.textContent = "You";
    turn.appendChild(label);
  }

  if (!pending) {
    const body = document.createElement("div");
    body.className = streaming ? "ss-prose ss-streaming-body" : "ss-prose";
    body.innerHTML = renderMarkdown(text);
    turn.appendChild(body);
  } else {
    const body = document.createElement("div");
    body.className = "ss-prose ss-streaming-body";
    turn.appendChild(body);
  }

  return turn;
}
