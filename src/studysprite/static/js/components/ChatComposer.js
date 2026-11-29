/* Reusable single-row auto-expanding chat composer with Send / Stop icon button */

const SEND_ICON = `
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M8 13V3.5M8 3.5L3.5 8M8 3.5L12.5 8" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
`;

const STOP_ICON = `
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
    <rect x="2.5" y="2.5" width="9" height="9" rx="1.5" fill="currentColor" />
  </svg>
`;

export function ChatComposer({ sending, onSend, onStop }) {
  const dock = document.createElement("div");
  dock.className = "ss-composer-dock";

  const form = document.createElement("form");
  form.className = "ss-composer-box ss-composer-row";

  const textarea = document.createElement("textarea");
  textarea.className = "ss-composer-input";
  textarea.rows = 1;
  textarea.placeholder = "Message StudySprite...";
  textarea.disabled = Boolean(sending);

  const autoResize = () => {
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
  };

  const submitCurrent = () => {
    const val = textarea.value.trim();
    if (val && !sending) {
      textarea.value = "";
      textarea.style.height = "auto";
      onSend(val);
    }
  };

  textarea.addEventListener("input", autoResize);
  textarea.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitCurrent();
    }
  });

  const actionBtn = document.createElement("button");
  actionBtn.type = sending ? "button" : "submit";
  actionBtn.className = "ss-btn ss-btn-primary ss-composer-send";
  actionBtn.setAttribute("aria-label", sending ? "Stop generating" : "Send message");
  actionBtn.innerHTML = sending ? STOP_ICON : SEND_ICON;

  if (sending && onStop) {
    actionBtn.addEventListener("click", (e) => {
      e.preventDefault();
      onStop();
    });
  }

  form.appendChild(textarea);
  form.appendChild(actionBtn);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!sending) {
      submitCurrent();
    }
  });

  dock.appendChild(form);
  return dock;
}
