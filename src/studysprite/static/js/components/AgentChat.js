/* Reusable minimalist conversational Assistant component */

import { renderMarkdown } from "../markdown.js";

const QUICK_PROMPTS = [
  "What should I work on first today?",
  "Summarize my active courses and pending tasks.",
  "Are there any recent announcements or policies I should know?",
];

export function AgentChat({ messages, sending, onSend }) {
  const wrap = document.createElement("div");

  const promptsRow = document.createElement("div");
  promptsRow.className = "ss-quick-prompts section-enter";
  promptsRow.style.setProperty("--stagger", "1");
  for (const text of QUICK_PROMPTS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ss-btn";
    btn.disabled = Boolean(sending);
    btn.textContent = text;
    btn.addEventListener("click", () => onSend(text));
    promptsRow.appendChild(btn);
  }
  wrap.appendChild(promptsRow);

  const feed = document.createElement("div");
  feed.className = "ss-chat-feed section-enter";
  feed.style.setProperty("--stagger", "2");

  if (!messages.length) {
    const empty = document.createElement("div");
    empty.className = "ss-empty";
    empty.textContent =
      "Ask anything about your synced Canvas courses, rubrics, deadlines, or study plans.";
    feed.appendChild(empty);
  } else {
    for (const msg of messages) {
      const turn = document.createElement("div");
      turn.className = "ss-chat-turn message-enter";

      const role = document.createElement("div");
      role.className = "ss-chat-role";
      role.textContent = msg.role === "user" ? "You" : "StudySprite";
      turn.appendChild(role);

      const body = document.createElement("div");
      body.className = "ss-prose";
      body.innerHTML = renderMarkdown(msg.text);
      turn.appendChild(body);

      feed.appendChild(turn);
    }
  }
  wrap.appendChild(feed);

  const form = document.createElement("form");
  form.className = "ss-chat-composer section-enter";
  form.style.setProperty("--stagger", "3");

  const textarea = document.createElement("textarea");
  textarea.className = "ss-textarea";
  textarea.rows = 3;
  textarea.placeholder = "Ask StudySprite about your assignments or courses...";
  textarea.disabled = Boolean(sending);
  textarea.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (textarea.value.trim() && !sending) {
        onSend(textarea.value.trim());
        textarea.value = "";
      }
    }
  });
  form.appendChild(textarea);

  const bar = document.createElement("div");
  bar.className = "ss-chat-bar";

  const hint = document.createElement("div");
  hint.className = "ss-status-line";
  hint.textContent = sending ? "Thinking..." : "Press Enter to send, Shift+Enter for new line";

  const sendBtn = document.createElement("button");
  sendBtn.type = "submit";
  sendBtn.className = "ss-btn ss-btn-primary";
  sendBtn.disabled = Boolean(sending);
  sendBtn.textContent = sending ? "Sending..." : "Send";

  bar.appendChild(hint);
  bar.appendChild(sendBtn);
  form.appendChild(bar);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (textarea.value.trim() && !sending) {
      onSend(textarea.value.trim());
      textarea.value = "";
    }
  });

  wrap.appendChild(form);
  return wrap;
}
