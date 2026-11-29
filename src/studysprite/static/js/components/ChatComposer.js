/* Reusable single-row auto-expanding chat composer (no model label) */

export function ChatComposer({ sending, onSend }) {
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

  const sendBtn = document.createElement("button");
  sendBtn.type = "submit";
  sendBtn.className = "ss-btn ss-btn-primary ss-composer-send";
  sendBtn.disabled = Boolean(sending);
  sendBtn.textContent = sending ? "Sending..." : "Send";

  form.appendChild(textarea);
  form.appendChild(sendBtn);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submitCurrent();
  });

  dock.appendChild(form);
  return dock;
}
