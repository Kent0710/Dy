/* Reusable single-row auto-expanding chat composer with Stop action while streaming */

export function ChatComposer({ sending, onSend, onStop }) {
  const dock = document.createElement("div");
  dock.className = "ss-composer-dock";

  const form = document.createElement("form");
  form.className = "ss-composer-box ss-composer-row";

  const textarea = document.createElement("textarea");
  textarea.className = "ss-composer-input";
  textarea.rows = 1;
  textarea.placeholder = "Message StudySprite...";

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
      if (!sending) {
        submitCurrent();
      }
    }
  });

  const actionBtn = document.createElement("button");
  if (sending) {
    actionBtn.type = "button";
    actionBtn.className = "ss-btn ss-composer-send";
    actionBtn.textContent = "Stop";
    actionBtn.addEventListener("click", () => {
      if (onStop) onStop();
    });
  } else {
    actionBtn.type = "submit";
    actionBtn.className = "ss-btn ss-btn-primary ss-composer-send";
    actionBtn.textContent = "Send";
  }

  form.appendChild(textarea);
  form.appendChild(actionBtn);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submitCurrent();
  });

  dock.appendChild(form);
  return dock;
}
