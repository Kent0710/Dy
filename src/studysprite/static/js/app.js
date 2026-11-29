/* StudySprite Pure Chat-First App Store (Dark Mode Liquid Glass + SQLite Persistence + Abortable SSE) */

const V = new URL(import.meta.url).search;
const [{ api }, { AgentChat }, { renderFlowSteps }, { NavSidebar }, { renderMarkdown }] =
  await Promise.all([
    import(`./api.js${V}`),
    import(`./components/AgentChat.js${V}`),
    import(`./components/ChatMessage.js${V}`),
    import(`./components/NavSidebar.js${V}`),
    import(`./markdown.js${V}`),
  ]);

const state = {
  status: null,
  chats: [],
  activeChatId: null,
  messagesByChat: {},
  syncing: false,
  syncNote: "",
  sending: false,
  streamingText: "",
  flowSteps: [],
  abortController: null,
};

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

function handleStop() {
  if (state.abortController) {
    state.abortController.abort();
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
  state.abortController = new AbortController();
  render();

  try {
    const finalReply = await api.chatStream(
      text,
      priorHistory,
      chatId,
      (evt) => {
        if (evt.type === "step") {
          state.flowSteps = [...state.flowSteps, evt.step];
          updateFlowDom(state.flowSteps);
        } else if (evt.type === "chunk") {
          state.streamingText = evt.fullText;
          updateStreamingDom(evt.fullText);
        }
      },
      state.abortController.signal
    );
    const replyText = finalReply.trim() || "No response returned.";
    state.messagesByChat[chatId] = [
      ...state.messagesByChat[chatId],
      { role: "assistant", text: replyText },
    ];
    await refreshServerState();
  } catch (err) {
    if (err.name === "AbortError") {
      const partial = state.streamingText.trim();
      state.messagesByChat[chatId] = [
        ...state.messagesByChat[chatId],
        { role: "assistant", text: partial ? `${partial}\n\n*(Stopped)*` : "*(Stopped)*" },
      ];
    } else {
      state.messagesByChat[chatId] = [
        ...state.messagesByChat[chatId],
        { role: "assistant", text: `Error: ${err.message}` },
      ];
    }
  } finally {
    state.abortController = null;
    state.streamingText = "";
    state.flowSteps = [];
    state.sending = false;
    render();
  }
}

function render() {
  root.innerHTML = "";

  root.appendChild(
    NavSidebar({
      chats: state.chats,
      activeChatId: state.activeChatId,
      syncing: state.syncing,
      syncNote: state.syncNote,
      onNewChat: handleNewChat,
      onSelectChat: handleSelectChat,
      onSync: handleSync,
    })
  );

  const main = document.createElement("main");
  main.className = "ss-main-chat";
  main.appendChild(
    AgentChat({
      messages: getActiveMessages(),
      sending: state.sending,
      streamingText: state.streamingText,
      flowSteps: state.flowSteps,
      status: state.status,
      onSend: handleSend,
      onStop: handleStop,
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
