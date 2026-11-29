/* Chat-First view with Chat vs Tasks choosing screen + upper-right New Chat in active chats */

const V = new URL(import.meta.url).search;
const [{ ChatComposer }, { ChatMessage }, { StudySpriteMascot3D }] = await Promise.all([
  import(`./ChatComposer.js${V}`),
  import(`./ChatMessage.js${V}`),
  import(`./StudySpriteMascot3D.js${V}`),
]);

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function AgentChat({
  messages,
  sending,
  streamingText,
  flowSteps,
  status,
  onSend,
  onOpenTasks,
  onNewChat,
}) {
  const isWelcome = !messages.length && !sending;
  const shell = document.createElement("div");
  shell.className = "ss-chat-shell";

  if (!isWelcome) {
    const topbar = document.createElement("div");
    topbar.className = "ss-chat-topbar";

    const spacer = document.createElement("div");
    topbar.appendChild(spacer);

    const actions = document.createElement("div");
    actions.className = "ss-topbar-actions";

    const tasksBtn = document.createElement("button");
    tasksBtn.type = "button";
    tasksBtn.className = "ss-btn";
    tasksBtn.textContent = "Tasks";
    tasksBtn.addEventListener("click", onOpenTasks);

    const newChatBtn = document.createElement("button");
    newChatBtn.type = "button";
    newChatBtn.className = "ss-btn";
    newChatBtn.disabled = Boolean(sending);
    newChatBtn.textContent = "New Chat";
    newChatBtn.addEventListener("click", onNewChat);

    actions.appendChild(tasksBtn);
    actions.appendChild(newChatBtn);
    topbar.appendChild(actions);
    shell.appendChild(topbar);
  }

  const scrollArea = document.createElement("div");
  scrollArea.className = "ss-chat-scroll";
  scrollArea.id = "ss-chat-scroll";

  if (isWelcome) {
    const empty = document.createElement("div");
    empty.className = "ss-chat-welcome page-enter";

    const mascotWrap = document.createElement("div");
    mascotWrap.className = "ss-welcome-mascot section-enter";
    mascotWrap.style.setProperty("--stagger", "0");
    mascotWrap.appendChild(StudySpriteMascot3D({ size: 148 }));
    empty.appendChild(mascotWrap);

    const heading = document.createElement("h1");
    heading.className = "ss-welcome-title section-enter";
    heading.style.setProperty("--stagger", "1");
    heading.textContent = `${getGreeting()}. What are we working on?`;
    empty.appendChild(heading);

    const grid = document.createElement("div");
    grid.className = "ss-prompt-grid section-enter";
    grid.style.setProperty("--stagger", "2");

    const chatCard = document.createElement("button");
    chatCard.type = "button";
    chatCard.className = "ss-prompt-item";
    chatCard.innerHTML = `
      <span class="ss-prompt-title">Chat</span>
      <span class="ss-prompt-body">Start a general conversation about your courses, deadlines, or study plans.</span>
    `;
    chatCard.addEventListener("click", () => {
      const input = shell.querySelector(".ss-composer-input");
      if (input) input.focus();
    });

    const pendingCount = status?.counts?.assignments_pending ?? 0;
    const tasksCard = document.createElement("button");
    tasksCard.type = "button";
    tasksCard.className = "ss-prompt-item";
    tasksCard.innerHTML = `
      <span class="ss-prompt-title">Tasks</span>
      <span class="ss-prompt-body">Browse ${pendingCount} synced Canvas assignments and click Work to tackle them on the go.</span>
    `;
    tasksCard.addEventListener("click", onOpenTasks);

    grid.appendChild(chatCard);
    grid.appendChild(tasksCard);
    empty.appendChild(grid);
    scrollArea.appendChild(empty);
  } else {
    const thread = document.createElement("div");
    thread.className = "ss-chat-thread page-enter";

    const lastAssistantIdx = messages.reduce(
      (acc, m, idx) => (m.role === "assistant" ? idx : acc),
      -1
    );

    messages.forEach((msg, idx) => {
      const isLatest3d = !sending && idx === lastAssistantIdx;
      thread.appendChild(
        ChatMessage({ role: msg.role, text: msg.text, use3d: isLatest3d })
      );
    });

    if (sending) {
      const liveMsg = ChatMessage({
        role: "assistant",
        text: streamingText || "",
        pending: !streamingText,
        streaming: true,
        flowSteps,
        use3d: true,
      });
      liveMsg.id = "ss-streaming-turn";
      thread.appendChild(liveMsg);
    }

    scrollArea.appendChild(thread);
  }

  shell.appendChild(scrollArea);
  shell.appendChild(
    ChatComposer({
      sending,
      onSend,
    })
  );

  queueMicrotask(() => {
    scrollArea.scrollTop = scrollArea.scrollHeight;
  });

  return shell;
}
