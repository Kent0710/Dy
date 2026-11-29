/* Pure Chat-First view composing ChatMessage, ChatComposer, and 3D StudySpriteMascot3D */

const V = new URL(import.meta.url).search;
const [{ ChatComposer }, { ChatMessage }, { StudySpriteMascot3D }] = await Promise.all([
  import(`./ChatComposer.js${V}`),
  import(`./ChatMessage.js${V}`),
  import(`./StudySpriteMascot3D.js${V}`),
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

export function AgentChat({ messages, sending, streamingText, flowSteps, status, onSend }) {
  const isWelcome = !messages.length && !sending;
  const shell = document.createElement("div");
  shell.className = isWelcome ? "ss-chat-shell ss-chat-shell-welcome" : "ss-chat-shell";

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

    for (const prompt of STARTER_PROMPTS) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "ss-prompt-item";
      card.disabled = Boolean(sending);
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
  shell.appendChild(
    ChatComposer({
      sending,
      modelName: status?.gemini_model,
      onSend,
    })
  );

  queueMicrotask(() => {
    scrollArea.scrollTop = scrollArea.scrollHeight;
  });

  return shell;
}
