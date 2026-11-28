/* Reusable sticky bottom chat composer component */

export function ChatComposer({ sending, modelName, onSend }) {
  const dock = document.createElement("div");
  dock.className = "ss-composer-dock";

  const form = document.createElement("form");
  form.className = "ss-composer-box";

  const textarea = document.createElement("textarea");
  textarea.className = "ss-composer-input";
  textarea.rows = 2;
  textarea.placeholder = "Message StudySprite...";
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

  const meta = document.createElement("span");
  meta.className = "ss-meta-caption";
  meta.textContent = modelName || "gemini-3.8-flash";

  const sendBtn = document.createElement("button");
  sendBtn.type = "submit";
  sendBtn.className = "ss-btn ss-btn-primary";
  sendBtn.disabled = Boolean(sending);
  sendBtn.textContent = sending ? "Sending..." : "Send";

  bar.appendChild(meta);
  bar.appendChild(sendBtn);
  form.appendChild(bar);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submitCurrent();
  });

  dock.appendChild(form);
  return dock;
}
