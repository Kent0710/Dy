/* Claude-inspired minimalist Chat-first component (zero emojis, icons, badges, circles) */

import { renderMarkdown } from "../markdown.js";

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

export function AgentChat({ messages, sending, status, onSend, onSync, syncing }) {
  const shell = document.createElement("div");
  shell.className = "ss-chat-shell";

  const scrollArea = document.createElement("div");
  scrollArea.className = "ss-chat-scroll";

  if (!messages.length) {
    const empty = document.createElement("div");
    empty.className = "ss-chat-welcome page-enter";

    const heading = document.createElement("h1");
    heading.className = "ss-welcome-title section-enter";
    heading.style.setProperty("--stagger", "0");
    heading.textContent = `${getGreeting()}. What are we working on?`;
    empty.appendChild(heading);

    const counts = status?.counts;
    const sub = document.createElement("p");
    sub.className = "ss-welcome-sub section-enter";
    sub.style.setProperty("--stagger", "1");
    sub.textContent = counts
      ? `${counts.courses} courses and ${counts.assignments_pending} pending assignments synced locally.`
      : "Connected to your Canvas workspace on StudySprite.";
    empty.appendChild(sub);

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
    thread.className = "ss-chat-thread";

    for (const msg of messages) {
      const turn = document.createElement("article");
      turn.className =
        msg.role === "user"
          ? "ss-turn ss-turn-user message-enter"
          : "ss-turn ss-turn-assistant message-enter";

      const label = document.createElement("div");
      label.className = "ss-chat-role";
      label.textContent = msg.role === "user" ? "You" : "StudySprite";
      turn.appendChild(label);

      const body = document.createElement("div");
      body.className = "ss-prose";
      body.innerHTML = renderMarkdown(msg.text);
      turn.appendChild(body);

      thread.appendChild(turn);
    }

    if (sending) {
      const thinking = document.createElement("article");
      thinking.className = "ss-turn ss-turn-assistant message-enter";
      thinking.innerHTML = `
        <div class="ss-chat-role">StudySprite</div>
        <div class="ss-status-line">Thinking...</div>
      `;
      thread.appendChild(thinking);
    }

    scrollArea.appendChild(thread);
  }

  shell.appendChild(scrollArea);

  // Sticky bottom Claude-style composer dock
  const dock = document.createElement("div");
  dock.className = "ss-composer-dock";

  const form = document.createElement("form");
  form.className = "ss-composer-box";

  const textarea = document.createElement("textarea");
  textarea.className = "ss-composer-input";
  textarea.rows = 2;
  textarea.placeholder = "Message StudySprite about your Canvas courses, deadlines, or study plans...";
  textarea.disabled = Boolean(sending);

  const submitCurrent = () => {
    const val = textarea.value.trim();
    if (val && !sending) {
      textarea.value = "";
      onSend(val);
    }
  };

  textarea.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitCurrent();
    }
  });
  form.appendChild(textarea);

  const bar = document.createElement("div");
  bar.className = "ss-composer-bar";

  const leftActions = document.createElement("div");
  leftActions.className = "ss-composer-meta";

  const syncInline = document.createElement("button");
  syncInline.type = "button";
  syncInline.className = "ss-btn ss-btn-ghost";
  syncInline.disabled = Boolean(syncing);
  syncInline.textContent = syncing ? "Syncing..." : "Sync Canvas";
  syncInline.addEventListener("click", onSync);
  leftActions.appendChild(syncInline);

  const modelLabel = document.createElement("span");
  modelLabel.className = "ss-meta-caption";
  modelLabel.textContent = status?.gemini_model || "gemini-3.8-flash";
  leftActions.appendChild(modelLabel);

  const sendBtn = document.createElement("button");
  sendBtn.type = "submit";
  sendBtn.className = "ss-btn ss-btn-primary";
  sendBtn.disabled = Boolean(sending);
  sendBtn.textContent = sending ? "Sending..." : "Send";

  bar.appendChild(leftActions);
  bar.appendChild(sendBtn);
  form.appendChild(bar);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submitCurrent();
  });

  dock.appendChild(form);
  shell.appendChild(dock);

  queueMicrotask(() => {
    scrollArea.scrollTop = scrollArea.scrollHeight;
  });

  return shell;
}
