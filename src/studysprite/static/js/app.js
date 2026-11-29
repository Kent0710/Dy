/* StudySprite App Store (Non-blocking per-chat streaming, home/chat/tasks routes, SQLite sync) */

const V = new URL(import.meta.url).search;
const [{ api }, { AgentChat }, { renderFlowSteps }, { NavSidebar }, { TasksView }, { renderMarkdown }] =
  await Promise.all([
    import(`./api.js${V}`),
    import(`./components/AgentChat.js${V}`),
    import(`./components/ChatMessage.js${V}`),
    import(`./components/NavSidebar.js${V}`),
    import(`./components/TasksView.js${V}`),
    import(`./markdown.js${V}`),
  ]);

const state = {
  route: "home", // "home" | "chat" | "tasks"
  status: null,
  courses: [],
  tasks: [],
  modules: [],
  selectedCourseId: null,
  chats: [],
  activeChatId: null,
  messagesByChat: {},
  syncing: false,
  syncNote: "",
  sendingByChat: {},
  streamingByChat: {},
  flowByChat: {},
  abortByChat: {},
};

const root = document.getElementById("app");

function getActiveMessages() {
  if (!state.activeChatId) return [];
  return state.messagesByChat[state.activeChatId] || [];
}

function isChatSending(chatId) {
  return Boolean(chatId && state.sendingByChat[chatId]);
}

function handleGoHome() {
  state.route = "home";
  state.activeChatId = null;
  render();
}

function handleEnterChat() {
  state.route = "chat";
  state.activeChatId = null;
  render();
}

function handleNewChat() {
  state.route = "chat";
  state.activeChatId = null;
  render();
}

function handleOpenTasks() {
  state.route = "tasks";
  state.selectedCourseId = null;
  render();
}

function handleSelectCourse(courseId) {
  state.selectedCourseId = courseId;
  render();
}

async function handleSelectChat(chatId) {
  state.route = "chat";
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

async function handleTaskStatusChange(assignmentId, status) {
  try {
    await api.setTaskStatus(assignmentId, status);
  } catch (err) {
    state.syncNote = err.message;
    render();
  }
}

async function handleWorkTask(item) {
  state.route = "chat";
  const taskChatId = `task-${item.assignment.id}`;
  state.activeChatId = taskChatId;

  // Load prior messages for this task thread from SQLite if it already exists
  if (!state.messagesByChat[taskChatId] && state.chats.some((c) => c.id === taskChatId)) {
    try {
      const res = await api.getChat(taskChatId);
      state.messagesByChat[taskChatId] = res.messages || [];
    } catch (err) {
      state.syncNote = err.message;
    }
  }

  const course = item.assignment.course_name || "my course";
  const status =
    item.assignment.task_status && item.assignment.task_status !== "pending"
      ? item.assignment.task_status
      : item.assignment.has_submitted
        ? "done"
        : "pending";

  let prompt;
  if (status === "done") {
    prompt =
      `Let's review "${item.assignment.name}" (assignment_id=${item.assignment.id}) for ${course}. ` +
      `Check any synced details and notes, summarize the key takeaways, and ask what I'd like to double-check together.`;
  } else if (status === "in_progress") {
    prompt =
      `Let's continue working on "${item.assignment.name}" (assignment_id=${item.assignment.id}) for ${course}. ` +
      `Check our saved progress and details, summarize where we left off, and invite me to paste or share what we're tackling next so we can work on it together.`;
  } else {
    prompt =
      `Let's work together on "${item.assignment.name}" (assignment_id=${item.assignment.id}) for ${course}. ` +
      `Sync/prepare its workspace silently in the background, summarize what Canvas says about it, and invite me to paste any questions, readings, or rubric details here so we can solve and draft it together.`;
  }
  await handleSend(prompt, { chatId: taskChatId, title: item.assignment.name });
}

async function refreshServerState() {
  const [status, chatsRes, triageRes, modulesRes] = await Promise.all([
    api.getStatus(),
    api.listChats(),
    api.getTriage(true),
    api.getModules().catch(() => ({ items: [] })),
  ]);
  state.status = status;
  state.chats = chatsRes.chats || [];
  state.courses = triageRes.courses || [];
  state.tasks = triageRes.items || [];
  state.modules = modulesRes.items || [];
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

function updateFlowDom(chatId, steps) {
  if (state.route !== "chat" || state.activeChatId !== chatId) return;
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

function updateStreamingDom(chatId, fullText) {
  if (state.route !== "chat" || state.activeChatId !== chatId) return;
  const turn = document.getElementById("ss-streaming-turn");
  if (!turn) return;
  const mascot = turn.querySelector(".ss-mascot-3d-wrap, .ss-mascot-wrap");
  if (mascot && mascot.dataset.state !== "talking") {
    mascot.dataset.state = "talking";
  }
  const flow = turn.querySelector(".ss-flow-outline");
  if (flow) {
    flow.remove();
  }
  const body = turn.querySelector(".ss-prose");
  if (body) {
    const tmp = document.createElement("div");
    tmp.innerHTML = renderMarkdown(fullText);
    const nextNodes = Array.from(tmp.childNodes);
    const curNodes = Array.from(body.childNodes);
    for (let i = 0; i < nextNodes.length; i++) {
      const next = nextNodes[i];
      const cur = curNodes[i];
      if (!cur) {
        body.appendChild(next);
      } else if (
        cur.nodeType !== next.nodeType ||
        cur.outerHTML !== next.outerHTML ||
        cur.textContent !== next.textContent
      ) {
        body.replaceChild(next, cur);
      }
    }
    while (body.childNodes.length > nextNodes.length) {
      body.removeChild(body.lastChild);
    }
  }
  const scrollArea = document.getElementById("ss-chat-scroll");
  if (scrollArea) {
    scrollArea.scrollTop = scrollArea.scrollHeight;
  }
}

function handleStop(chatId = state.activeChatId) {
  const controller = chatId ? state.abortByChat[chatId] : null;
  if (controller) {
    controller.abort();
  }
}

async function handleSend(text, opts = {}) {
  state.route = "chat";
  let chatId = opts.chatId || state.activeChatId;
  if (!chatId) {
    chatId = `chat-${Date.now()}`;
  }
  if (!state.chats.some((c) => c.id === chatId)) {
    const rawTitle = opts.title || text;
    const title = rawTitle.length > 36 ? `${rawTitle.slice(0, 36)}...` : rawTitle;
    state.chats = [{ id: chatId, title }, ...state.chats];
  }
  state.activeChatId = chatId;
  if (!state.messagesByChat[chatId]) {
    state.messagesByChat[chatId] = [];
  }

  const existing = state.messagesByChat[chatId] || [];
  const priorHistory = existing.slice(-8);
  const controller = new AbortController();
  state.messagesByChat[chatId] = [...existing, { role: "user", text }];
  state.sendingByChat[chatId] = true;
  state.streamingByChat[chatId] = "";
  state.flowByChat[chatId] = [];
  state.abortByChat[chatId] = controller;
  render({ animate: existing.length === 0 });

  try {
    const finalReply = await api.chatStream(
      text,
      priorHistory,
      chatId,
      (evt) => {
        if (evt.type === "step") {
          state.flowByChat[chatId] = [...(state.flowByChat[chatId] || []), evt.step];
          updateFlowDom(chatId, state.flowByChat[chatId]);
        } else if (evt.type === "chunk") {
          state.streamingByChat[chatId] = evt.fullText;
          updateStreamingDom(chatId, evt.fullText);
        }
      },
      controller.signal
    );
    const replyText = finalReply.trim() || "No response returned.";
    state.messagesByChat[chatId] = [
      ...(state.messagesByChat[chatId] || []),
      { role: "assistant", text: replyText },
    ];
    await refreshServerState();
  } catch (err) {
    if (err.name === "AbortError") {
      const partial = (state.streamingByChat[chatId] || "").trim();
      state.messagesByChat[chatId] = [
        ...(state.messagesByChat[chatId] || []),
        { role: "assistant", text: partial ? `${partial}\n\n*(Stopped)*` : "*(Stopped)*" },
      ];
    } else {
      state.messagesByChat[chatId] = [
        ...(state.messagesByChat[chatId] || []),
        { role: "assistant", text: `Error: ${err.message}` },
      ];
    }
  } finally {
    delete state.sendingByChat[chatId];
    delete state.streamingByChat[chatId];
    delete state.flowByChat[chatId];
    delete state.abortByChat[chatId];
    render({ animate: false });
  }
}

function render({ animate = true } = {}) {
  const activeMsgs = getActiveMessages();
  const activeSending = isChatSending(state.activeChatId);
  const isWelcome = state.route !== "tasks" && !activeMsgs.length && !activeSending;

  root.innerHTML = "";
  root.className = isWelcome ? "ss-layout ss-layout-welcome" : "ss-layout";

  root.appendChild(
    NavSidebar({
      route: state.route,
      chats: state.chats,
      activeChatId: state.activeChatId,
      syncing: state.syncing,
      syncNote: state.syncNote,
      onSelectChat: handleSelectChat,
      onSync: handleSync,
      onGoHome: handleGoHome,
      onOpenTasks: handleOpenTasks,
      onNewChat: handleNewChat,
    })
  );

  const main = document.createElement("main");
  main.className = "ss-main-chat";

  if (state.route === "tasks") {
    main.appendChild(
      TasksView({
        tasks: state.tasks,
        courses: state.courses,
        selectedCourseId: state.selectedCourseId,
        syncing: state.syncing,
        onSelectCourse: handleSelectCourse,
        onWorkTask: handleWorkTask,
        onStatusChange: handleTaskStatusChange,
        onNewChat: handleNewChat,
        onBack: handleGoHome,
        onSync: handleSync,
      })
    );
  } else {
    main.appendChild(
      AgentChat({
        mode: state.route === "chat" ? "chat" : "home",
        messages: activeMsgs,
        sending: activeSending,
        streamingText: state.streamingByChat[state.activeChatId] || "",
        flowSteps: state.flowByChat[state.activeChatId] || [],
        modules: state.modules,
        status: state.status,
        animate,
        onSend: handleSend,
        onStop: () => handleStop(state.activeChatId),
        onEnterChat: handleEnterChat,
        onOpenTasks: handleOpenTasks,
        onGoHome: handleGoHome,
        onNewChat: handleNewChat,
      })
    );
  }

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
