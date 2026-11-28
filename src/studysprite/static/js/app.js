/* StudySprite Pure Chat-First App Store & Real-Time SSE Streaming */

const V = new URL(import.meta.url).search;
const [{ api }, { AgentChat }, { NavSidebar }, { renderMarkdown }] = await Promise.all([
  import(`./api.js${V}`),
  import(`./components/AgentChat.js${V}`),
  import(`./components/NavSidebar.js${V}`),
  import(`./markdown.js${V}`),
]);

const STORAGE_KEY = "studysprite.chats.v1";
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

function loadChats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistChats(chats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats.slice(0, 30)));
  } catch {
    // Ignore storage quota errors
  }
}

const state = {
  status: null,
  chats: loadChats(),
  activeChatId: null,
  theme: resolveInitialTheme(),
  syncing: false,
  syncNote: "",
  sending: false,
  streamingText: "",
};

applyTheme(state.theme);

const root = document.getElementById("app");

function getActiveChat() {
  return state.chats.find((c) => c.id === state.activeChatId) || null;
}

function handleNewChat() {
  if (state.sending) return;
  state.activeChatId = null;
  render();
}

function handleSelectChat(chatId) {
  if (state.sending) return;
  state.activeChatId = chatId;
  render();
}

function handleToggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  applyTheme(state.theme);
  render();
}

async function refreshStatus() {
  state.status = await api.getStatus();
}

async function handleSync() {
  state.syncing = true;
  state.syncNote = "";
  render();
  try {
    const res = await api.syncCanvas();
    state.syncNote = `Synced ${res.synced.courses} courses, ${res.synced.assignments} items`;
    await refreshStatus();
  } catch (err) {
    state.syncNote = err.message;
  } finally {
    state.syncing = false;
    render();
  }
}

function updateStreamingDom(fullText) {
  const turn = document.getElementById("ss-streaming-turn");
  if (!turn) return;
  const mascot = turn.querySelector(".ss-mascot-3d-wrap, .ss-mascot-wrap");
  if (mascot) {
    mascot.dataset.state = "talking";
  }
  const thinking = turn.querySelector(".ss-thinking-text");
  if (thinking) {
    thinking.remove();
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
  let chat = getActiveChat();
  if (!chat) {
    chat = {
      id: `chat-${Date.now()}`,
      title: text.length > 36 ? `${text.slice(0, 36)}...` : text,
      messages: [],
    };
    state.chats = [chat, ...state.chats];
    state.activeChatId = chat.id;
  }

  const priorHistory = chat.messages.slice(-8);
  chat.messages = [...chat.messages, { role: "user", text }];
  persistChats(state.chats);
  state.sending = true;
  state.streamingText = "";
  render();

  try {
    const finalReply = await api.chatStream(text, priorHistory, (_chunk, accumulated) => {
      state.streamingText = accumulated;
      updateStreamingDom(accumulated);
    });
    const replyText = finalReply.trim() || "No response returned.";
    chat.messages = [...chat.messages, { role: "assistant", text: replyText }];
  } catch (err) {
    chat.messages = [...chat.messages, { role: "assistant", text: `Error: ${err.message}` }];
  } finally {
    state.streamingText = "";
    state.sending = false;
    persistChats(state.chats);
    render();
  }
}

function render() {
  root.innerHTML = "";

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
  const active = getActiveChat();
  main.appendChild(
    AgentChat({
      messages: active ? active.messages : [],
      sending: state.sending,
      streamingText: state.streamingText,
      status: state.status,
      onSend: handleSend,
    })
  );

  root.appendChild(main);
}

async function init() {
  render();
  try {
    await refreshStatus();
  } catch (err) {
    state.syncNote = err.message;
  }
  render();
}

init();
