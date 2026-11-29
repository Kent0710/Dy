/* Reusable Liquid Glass Dropdown Component (zero SVG icons, smooth open/close micro-animation) */

let activeDropdownCloser = null;

export function GlassDropdown({
  value,
  options,
  labelPrefix = "",
  align = "left",
  ariaLabel = "Select option",
  onChange,
}) {
  const root = document.createElement("div");
  root.className = "ss-dropdown";

  let currentValue = String(value);

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "ss-dropdown-trigger";
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-label", ariaLabel);

  const triggerText = document.createElement("span");
  triggerText.className = "ss-dropdown-label";

  const chevron = document.createElement("span");
  chevron.className = "ss-dropdown-chevron";
  chevron.setAttribute("aria-hidden", "true");

  trigger.appendChild(triggerText);
  trigger.appendChild(chevron);

  const menu = document.createElement("div");
  menu.className = align === "right" ? "ss-dropdown-menu ss-dropdown-menu-right" : "ss-dropdown-menu";
  menu.setAttribute("role", "listbox");

  function updateTriggerLabel() {
    const selected = options.find((o) => String(o.value) === currentValue) || options[0];
    const label = selected ? selected.label : "";
    triggerText.textContent = labelPrefix ? `${labelPrefix}${label}` : label;
  }

  function renderOptions() {
    menu.innerHTML = "";
    for (const opt of options) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "ss-dropdown-option";
      item.setAttribute("role", "option");
      const isSelected = String(opt.value) === currentValue;
      item.setAttribute("aria-selected", String(isSelected));
      item.textContent = opt.label;

      item.addEventListener("click", (e) => {
        e.stopPropagation();
        const nextVal = String(opt.value);
        close();
        if (nextVal !== currentValue) {
          currentValue = nextVal;
          updateTriggerLabel();
          renderOptions();
          if (onChange) onChange(nextVal);
        }
      });

      menu.appendChild(item);
    }
  }

  function close() {
    if (!root.classList.contains("is-open")) return;
    root.classList.remove("is-open");
    trigger.setAttribute("aria-expanded", "false");
    if (activeDropdownCloser === close) {
      activeDropdownCloser = null;
    }
    document.removeEventListener("click", handleDocClick);
    document.removeEventListener("keydown", handleKeyDown);
  }

  function open() {
    if (activeDropdownCloser && activeDropdownCloser !== close) {
      activeDropdownCloser();
    }
    root.classList.add("is-open");
    trigger.setAttribute("aria-expanded", "true");
    activeDropdownCloser = close;
    setTimeout(() => {
      document.addEventListener("click", handleDocClick);
      document.addEventListener("keydown", handleKeyDown);
    }, 0);
  }

  function handleDocClick(e) {
    if (!root.contains(e.target)) {
      close();
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Escape") {
      close();
      trigger.focus();
    }
  }

  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    if (root.classList.contains("is-open")) {
      close();
    } else {
      open();
    }
  });

  updateTriggerLabel();
  renderOptions();

  root.appendChild(trigger);
  root.appendChild(menu);
  return root;
}
