/* Reusable typographic page header with optional action slot */

export function SectionHeader({ title, subtitle, actionLabel, actionDisabled, onAction }) {
  const header = document.createElement("header");
  header.className = "ss-header section-enter";
  header.style.setProperty("--stagger", "0");

  const textWrap = document.createElement("div");
  const h1 = document.createElement("h1");
  h1.className = "ss-title";
  h1.textContent = title;
  textWrap.appendChild(h1);

  if (subtitle) {
    const p = document.createElement("p");
    p.className = "ss-subtitle";
    p.textContent = subtitle;
    textWrap.appendChild(p);
  }
  header.appendChild(textWrap);

  if (actionLabel && onAction) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ss-btn ss-btn-primary";
    btn.disabled = Boolean(actionDisabled);
    btn.textContent = actionLabel;
    btn.addEventListener("click", onAction);
    header.appendChild(btn);
  }

  return header;
}
