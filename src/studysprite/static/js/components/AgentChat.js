/* Chat-First view supporting:
 * - mode="home": Choosing screen (Chat vs Tasks, no topbar buttons)
 * - mode="chat": General chat starter (4 suggestion cards + Back button) or active thread (Back, Tasks, New Chat)
 */

const V = new URL(import.meta.url).search;
const [{ ChatComposer }, { ChatMessage }, { StudySpriteMascot3D }, { CHAT_ICON_SVG, TASK_ICON_SVG }] =
  await Promise.all([
    import(`./ChatComposer.js${V}`),
    import(`./ChatMessage.js${V}`),
    import(`./StudySpriteMascot3D.js${V}`),
    import(`./NavSidebar.js${V}`),
  ]);

const STARTER_PROMPTS = [
  {
    title: "Prioritize my week",
    body: "What should I focus on first based on due dates and points?",
  },
  {
    title: "Course overview",
    body: "Summarize my active Canvas courses and pending assignments.",
  },
  {
    title: "Announcements and policies",
    body: "Check my synced announcements for deadlines or late policies.",
  },
  {
    title: "Build a study plan",
    body: "Break down my top pending assignment into a step-by-step plan.",
  },
];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function AgentChat({
  mode = "home",
  messages,
  sending,
  streamingText,
  flowSteps,
  status,
  onSend,
  onStop,
  onEnterChat,
  onOpenTasks,
  onGoHome,
  onNewChat,
}) {
  const isHomeChoosing = mode === "home" && !messages.length && !sending;
  const isChatEmpty = mode === "chat" && !messages.length && !sending;

  const shell = document.createElement("div");
  shell.className = "ss-chat-shell";

  if (!isHomeChoosing) {
    const topbar = document.createElement("div");
    topbar.className = "ss-chat-topbar";

    const homeBtn = document.createElement("button");
    homeBtn.type = "button";
    homeBtn.className = "ss-btn";
    homeBtn.textContent = "Home";
    homeBtn.addEventListener("click", onGoHome);
    topbar.appendChild(homeBtn);

    const actions = document.createElement("div");
    actions.className = "ss-topbar-actions";

    const tasksBtn = document.createElement("button");
    tasksBtn.type = "button";
    tasksBtn.className = "ss-btn";
    tasksBtn.textContent = "Tasks";
    tasksBtn.addEventListener("click", onOpenTasks);
    actions.appendChild(tasksBtn);

    if (!isChatEmpty) {
      const newChatBtn = document.createElement("button");
      newChatBtn.type = "button";
      newChatBtn.className = "ss-btn";
      newChatBtn.textContent = "New Chat";
      newChatBtn.addEventListener("click", onNewChat);
      actions.appendChild(newChatBtn);
    }

    topbar.appendChild(actions);
    shell.appendChild(topbar);
  }

  const scrollArea = document.createElement("div");
  scrollArea.className = isHomeChoosing
    ? "ss-chat-scroll ss-chat-scroll-home"
    : "ss-chat-scroll";
  scrollArea.id = "ss-chat-scroll";

  if (isHomeChoosing) {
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
    grid.className = "ss-prompt-grid ss-home-grid section-enter";
    grid.style.setProperty("--stagger", "2");

    const chatCard = document.createElement("button");
    chatCard.type = "button";
    chatCard.className = "ss-prompt-item";
    chatCard.innerHTML = `
      <span class="ss-prompt-title">${CHAT_ICON_SVG}<span>Chat</span></span>
      <span class="ss-prompt-body">Start a general conversation about your courses, deadlines, or study plans.</span>
    `;
    chatCard.addEventListener("click", onEnterChat);

    const pendingCount = status?.counts?.assignments_pending ?? 0;
    const tasksCard = document.createElement("button");
    tasksCard.type = "button";
    tasksCard.className = "ss-prompt-item";
    tasksCard.innerHTML = `
      <span class="ss-prompt-title">${TASK_ICON_SVG}<span>Tasks</span></span>
      <span class="ss-prompt-body">Browse ${pendingCount} synced Canvas assignments and click Work to tackle them on the go.</span>
    `;
    tasksCard.addEventListener("click", onOpenTasks);

    grid.appendChild(chatCard);
    grid.appendChild(tasksCard);
    empty.appendChild(grid);
    scrollArea.appendChild(empty);
  } else if (isChatEmpty) {
    const empty = document.createElement("div");
    empty.className = "ss-chat-welcome page-enter";

    const mascotWrap = document.createElement("div");
    mascotWrap.className = "ss-welcome-mascot section-enter";
    mascotWrap.style.setProperty("--stagger", "0");
    mascotWrap.appendChild(StudySpriteMascot3D({ size: 128 }));
    empty.appendChild(mascotWrap);

    const heading = document.createElement("h1");
    heading.className = "ss-welcome-title section-enter";
    heading.style.setProperty("--stagger", "1");
    heading.textContent = "Ask StudySprite anything.";
    empty.appendChild(heading);

    const grid = document.createElement("div");
    grid.className = "ss-prompt-grid section-enter";
    grid.style.setProperty("--stagger", "2");

    for (const prompt of STARTER_PROMPTS) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "ss-prompt-item";
      card.innerHTML = `
        <span class="ss-prompt-title">${prompt.title}</span>
        <span class="ss-prompt-body">${prompt.body}</span>
      `;
      card.addEventListener("click", () => onSend(prompt.body));
      grid.appendChild(card);
    }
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
  if (!isHomeChoosing) {
    shell.appendChild(
      ChatComposer({
        sending,
        onSend,
        onStop,
      })
    );
  }

  queueMicrotask(() => {
    scrollArea.scrollTop = scrollArea.scrollHeight;
  });

  return shell;
}
