/* Reusable single chat message turn component with live flow outline */

const V = new URL(import.meta.url).search;
const [{ renderMarkdown }, { StudySpriteMascot }, { StudySpriteMascot3D }] = await Promise.all([
  import(`../markdown.js${V}`),
  import(`./StudySpriteMascot.js${V}`),
  import(`./StudySpriteMascot3D.js${V}`),
]);

export function renderFlowSteps(steps) {
  if (!steps || !steps.length) {
    return `<div class="ss-flow-step ss-flow-active"><span class="ss-thinking-text">Starting<span class="ss-thinking-dots"><span>.</span><span>.</span><span>.</span></span></span></div>`;
  }
  const unique = [];
  for (const s of steps) {
    if (!unique.includes(s)) unique.push(s);
  }
  const visible = unique.slice(-3);
  return visible
    .map((label, idx) => {
      const isLast = idx === visible.length - 1;
      if (isLast) {
        return `<div class="ss-flow-step ss-flow-active message-enter"><span class="ss-thinking-text">${label}<span class="ss-thinking-dots"><span>.</span><span>.</span><span>.</span></span></span></div>`;
      }
      return `<div class="ss-flow-step ss-flow-done">${label}</div>`;
    })
    .join("");
}

export function ChatMessage({
  role,
  text,
  pending = false,
  streaming = false,
  flowSteps = [],
  use3d = false,
  animate = true,
}) {
  const turn = document.createElement("article");
  const enterCls = animate ? " message-enter" : "";
  turn.className =
    role === "user"
      ? `ss-turn ss-turn-user${enterCls}`
      : `ss-turn ss-turn-assistant${enterCls}`;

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
      const flow = document.createElement("div");
      flow.className = "ss-flow-outline";
      flow.innerHTML = renderFlowSteps(flowSteps);
      content.appendChild(flow);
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
