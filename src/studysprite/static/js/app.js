/* StudySprite Pure Chat-First App Store (SQLite Sprite Persistence + SSE Streaming) */

const V = new URL(import.meta.url).search;
const [{ api }, { AgentChat }, { renderFlowSteps }, { NavSidebar }, { renderMarkdown }] =
  await Promise.all([
    import(`./api.js${V}`),
    import(`./components/AgentChat.js${V}`),
    import(`./components/ChatMessage.js${V}`),
    import(`./components/NavSidebar.js${V}`),
    import(`./markdown.js${V}`),
  ]);

const THEME_KEY = "studysprite.theme.v1";

function resolveInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // Ignore storage errors
  }
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

const state = {
  status: null,
  chats: [],
  activeChatId: null,
  messagesByChat: {},
  theme: resolveInitialTheme(),
  syncing: false,
  syncNote: "",
  sending: false,
  streamingText: "",
  flowSteps: [],
};

applyTheme(state.theme);

const root = document.getElementById("app");

function getActiveMessages() {
  if (!state.activeChatId) return [];
  return state.messagesByChat[state.activeChatId] || [];
}

function handleNewChat() {
  if (state.sending) return;
  state.activeChatId = null;
  render();
}

async function handleSelectChat(chatId) {
  if (state.sending) return;
  state.activeChatId = chatId;
  if (!state.messagesByChat[chatId]) {
    try {
      const res = await api.getChat(chatId);
      state.messagesByChat[chatId] = res.messages || [];
    } catch (err) {
      state.syncNote = err.message;
    }
  }
  render();
}

function handleToggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  applyTheme(state.theme);
  render();
}

async function refreshServerState() {
  const [status, chatsRes] = await Promise.all([api.getStatus(), api.listChats()]);
  state.status = status;
  state.chats = chatsRes.chats || [];
}

async function handleSync() {
  state.syncing = true;
  state.syncNote = "";
  render();
  try {
    const res = await api.syncCanvas();
    state.syncNote = `Synced ${res.synced.courses} courses, ${res.synced.assignments} items`;
    await refreshServerState();
  } catch (err) {
    state.syncNote = err.message;
  } finally {
    state.syncing = false;
    render();
  }
}

function updateFlowDom(steps) {
  const turn = document.getElementById("ss-streaming-turn");
  if (!turn) return;
  const flow = turn.querySelector(".ss-flow-outline");
  if (flow) {
    flow.innerHTML = renderFlowSteps(steps);
  }
  const scrollArea = document.getElementById("ss-chat-scroll");
  if (scrollArea) {
    scrollArea.scrollTop = scrollArea.scrollHeight;
  }
}

function updateStreamingDom(fullText) {
  const turn = document.getElementById("ss-streaming-turn");
  if (!turn) return;
  const mascot = turn.querySelector(".ss-mascot-3d-wrap, .ss-mascot-wrap");
  if (mascot) {
    mascot.dataset.state = "talking";
  }
  const flow = turn.querySelector(".ss-flow-outline");
  if (flow) {
    flow.remove();
  }
  const body = turn.querySelector(".ss-prose");
  if (body) {
    body.innerHTML = renderMarkdown(fullText);
  }
  const scrollArea = document.getElementById("ss-chat-scroll");
  if (scrollArea) {
    scrollArea.scrollTop = scrollArea.scrollHeight;
  }
}

async function handleSend(text) {
  let chatId = state.activeChatId;
  if (!chatId) {
    chatId = `chat-${Date.now()}`;
    const title = text.length > 36 ? `${text.slice(0, 36)}...` : text;
    state.chats = [{ id: chatId, title }, ...state.chats];
    state.activeChatId = chatId;
    state.messagesByChat[chatId] = [];
  }

  const existing = state.messagesByChat[chatId] || [];
  const priorHistory = existing.slice(-8);
  state.messagesByChat[chatId] = [...existing, { role: "user", text }];
  state.sending = true;
  state.streamingText = "";
  state.flowSteps = [];
  render();

  try {
    const finalReply = await api.chatStream(text, priorHistory, chatId, (evt) => {
      if (evt.type === "step") {
        state.flowSteps = [...state.flowSteps, evt.step];
        updateFlowDom(state.flowSteps);
      } else if (evt.type === "chunk") {
        state.streamingText = evt.fullText;
        updateStreamingDom(evt.fullText);
      }
    });
    const replyText = finalReply.trim() || "No response returned.";
    state.messagesByChat[chatId] = [
      ...state.messagesByChat[chatId],
      { role: "assistant", text: replyText },
    ];
    await refreshServerState();
  } catch (err) {
    state.messagesByChat[chatId] = [
      ...state.messagesByChat[chatId],
      { role: "assistant", text: `Error: ${err.message}` },
    ];
  } finally {
    state.streamingText = "";
    state.flowSteps = [];
    state.sending = false;
    render();
  }
}

let glowTargetX = 54;
let glowTargetY = 44;
let glowCurX = 54;
let glowCurY = 44;
let glowRaf = 0;

function tickAuroraGlow() {
  if (!root.classList.contains("ss-layout-welcome")) {
    glowRaf = 0;
    return;
  }
  glowCurX += (glowTargetX - glowCurX) * 0.1;
  glowCurY += (glowTargetY - glowCurY) * 0.1;
  root.style.setProperty("--glow-x", `${glowCurX.toFixed(2)}%`);
  root.style.setProperty("--glow-y", `${glowCurY.toFixed(2)}%`);
  if (Math.abs(glowTargetX - glowCurX) > 0.05 || Math.abs(glowTargetY - glowCurY) > 0.05) {
    glowRaf = requestAnimationFrame(tickAuroraGlow);
  } else {
    glowRaf = 0;
  }
}

window.addEventListener(
  "pointermove",
  (e) => {
    if (!root.classList.contains("ss-layout-welcome")) return;
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    glowTargetX = Math.max(4, Math.min(96, (e.clientX / w) * 100));
    glowTargetY = Math.max(4, Math.min(96, (e.clientY / h) * 100));
    if (!glowRaf) {
      glowRaf = requestAnimationFrame(tickAuroraGlow);
    }
  },
  { passive: true }
);

function render() {
  const activeMsgs = getActiveMessages();
  const isWelcome = !activeMsgs.length && !state.sending;

  root.innerHTML = "";
  root.className = isWelcome ? "ss-layout ss-layout-welcome" : "ss-layout";

  if (isWelcome) {
    const aurora = document.createElement("div");
    aurora.className = "ss-aurora-layer";
    aurora.innerHTML = `
      <span class="ss-aurora-lobe ss-aurora-lobe-a"></span>
      <span class="ss-aurora-lobe ss-aurora-lobe-b"></span>
      <span class="ss-aurora-lobe ss-aurora-lobe-c"></span>
    `;
    root.appendChild(aurora);
  }

  root.appendChild(
    NavSidebar({
      chats: state.chats,
      activeChatId: state.activeChatId,
      theme: state.theme,
      syncing: state.syncing,
      syncNote: state.syncNote,
      onNewChat: handleNewChat,
      onSelectChat: handleSelectChat,
      onToggleTheme: handleToggleTheme,
      onSync: handleSync,
    })
  );

  const main = document.createElement("main");
  main.className = "ss-main-chat";
  main.appendChild(
    AgentChat({
      messages: activeMsgs,
      sending: state.sending,
      streamingText: state.streamingText,
      flowSteps: state.flowSteps,
      status: state.status,
      onSend: handleSend,
    })
  );

  root.appendChild(main);
}

async function init() {
  render();
  try {
    await refreshServerState();
  } catch (err) {
    state.syncNote = err.message;
  }
  render();
}

init();
