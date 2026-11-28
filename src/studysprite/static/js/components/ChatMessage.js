/* Reusable single chat message turn component (side-by-side avatar on assistant replies) */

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
    const avatarWrap = document.createElement("div");
    avatarWrap.className = "ss-assistant-avatar";

    const mascotState = pending ? "thinking" : streaming ? "talking" : "idle";
    const mascotEl = use3d
      ? StudySpriteMascot3D({ state: mascotState, size: 44 })
      : StudySpriteMascot({ state: mascotState, size: 40 });
    avatarWrap.appendChild(mascotEl);
    turn.appendChild(avatarWrap);

    const content = document.createElement("div");
    content.className = "ss-assistant-content";

    if (pending) {
      const thinking = document.createElement("div");
      thinking.className = "ss-thinking-text";
      thinking.innerHTML =
        `Thinking<span class="ss-thinking-dots"><span>.</span><span>.</span><span>.</span></span>`;
      content.appendChild(thinking);
    }

    const body = document.createElement("div");
    body.className = streaming ? "ss-prose ss-streaming-body" : "ss-prose";
    if (!pending) {
      body.innerHTML = renderMarkdown(text);
    }
    content.appendChild(body);
    turn.appendChild(content);
    return turn;
  }

  const body = document.createElement("div");
  body.className = "ss-prose";
  body.innerHTML = renderMarkdown(text);
  turn.appendChild(body);
  return turn;
}
