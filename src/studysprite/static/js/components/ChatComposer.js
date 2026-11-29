/* Reusable single-row auto-expanding chat composer with /context & @lesson autocomplete */

const SLASH_COMMANDS = [
  {
    value: "/context",
    title: "/context",
    meta: "Load context from synced Canvas lessons & modules first",
  },
];

export function ChatComposer({ sending, modules = [], onSend, onStop }) {
  const dock = document.createElement("div");
  dock.className = "ss-composer-dock";

  const form = document.createElement("form");
  form.className = "ss-composer-box ss-composer-row";

  const menu = document.createElement("div");
  menu.className = "ss-composer-menu";
  menu.hidden = true;
  form.appendChild(menu);

  const textarea = document.createElement("textarea");
  textarea.className = "ss-composer-input";
  textarea.rows = 1;
  textarea.placeholder = "Message Dy... (/context or @lesson)";

  let menuItems = [];
  let activeIndex = 0;
  let activeMatch = null; // { start, end, type: "slash" | "mention" }

  const closeMenu = () => {
    menu.hidden = true;
    menu.innerHTML = "";
    menuItems = [];
    activeMatch = null;
    activeIndex = 0;
  };

  const applySelection = (item) => {
    if (!activeMatch || !item || item.disabled) return;
    const before = textarea.value.slice(0, activeMatch.start);
    const after = textarea.value.slice(activeMatch.end);
    const inserted =
      activeMatch.type === "slash" ? `${item.value} ` : `@${item.title} `;
    textarea.value = `${before}${inserted}${after}`;
    const pos = before.length + inserted.length;
    textarea.focus();
    textarea.setSelectionRange(pos, pos);
    autoResize();
    closeMenu();
  };

  const renderMenu = () => {
    menu.innerHTML = "";
    if (!menuItems.length) {
      closeMenu();
      return;
    }
    menu.hidden = false;
    menuItems.forEach((item, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ss-composer-menu-item";
      if (idx === activeIndex) btn.classList.add("is-active");
      if (item.disabled) btn.disabled = true;

      const titleEl = document.createElement("span");
      titleEl.className = "ss-composer-menu-title";
      titleEl.textContent = item.title;

      const metaEl = document.createElement("span");
      metaEl.className = "ss-composer-menu-meta";
      metaEl.textContent = item.meta;

      btn.appendChild(titleEl);
      btn.appendChild(metaEl);
      btn.addEventListener("mousedown", (e) => {
        e.preventDefault();
        applySelection(item);
      });
      menu.appendChild(btn);
    });
  };

  const updateAutocomplete = () => {
    const pos = textarea.selectionStart ?? textarea.value.length;
    const head = textarea.value.slice(0, pos);

    const slashMatch = head.match(/(^|\s)(\/[a-zA-Z0-9_-]*)$/);
    if (slashMatch) {
      const q = slashMatch[2].toLowerCase();
      const filtered = SLASH_COMMANDS.filter((c) => c.title.startsWith(q));
      if (!filtered.length) {
        closeMenu();
        return;
      }
      activeMatch = {
        start: pos - slashMatch[2].length,
        end: pos,
        type: "slash",
      };
      menuItems = filtered;
      activeIndex = 0;
      renderMenu();
      return;
    }

    const mentionMatch = head.match(/(^|\s)(@[^\n@]*)$/);
    if (mentionMatch) {
      const q = mentionMatch[2].slice(1).trim().toLowerCase();
      activeMatch = {
        start: pos - mentionMatch[2].length,
        end: pos,
        type: "mention",
      };
      const matches = (modules || [])
        .filter((m) => {
          if (!q) return true;
          const hay = `${m.title} ${m.module_name} ${m.course_name}`.toLowerCase();
          return hay.includes(q);
        })
        .slice(0, 8)
        .map((m) => ({
          title: m.title,
          meta: `${m.course_name} / ${m.module_name}`,
        }));

      menuItems = matches.length
        ? matches
        : [
            {
              title: modules?.length ? "No matching lessons or modules" : "No lessons synced yet",
              meta: modules?.length
                ? "Try another keyword"
                : "Click Sync in the sidebar to load Canvas modules",
              disabled: true,
            },
          ];
      activeIndex = 0;
      renderMenu();
      return;
    }

    closeMenu();
  };

  const autoResize = () => {
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
  };

  const submitCurrent = () => {
    const val = textarea.value.trim();
    if (val && !sending) {
      closeMenu();
      textarea.value = "";
      textarea.style.height = "auto";
      onSend(val);
    }
  };

  textarea.addEventListener("input", () => {
    autoResize();
    updateAutocomplete();
  });

  textarea.addEventListener("keydown", (e) => {
    if (!menu.hidden && menuItems.length) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        activeIndex = (activeIndex + 1) % menuItems.length;
        renderMenu();
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        activeIndex = (activeIndex - 1 + menuItems.length) % menuItems.length;
        renderMenu();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu();
        return;
      }
      if ((e.key === "Enter" || e.key === "Tab") && !e.shiftKey) {
        const picked = menuItems[activeIndex];
        if (picked && !picked.disabled) {
          e.preventDefault();
          applySelection(picked);
          return;
        }
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!sending) {
        submitCurrent();
      }
    }
  });

  textarea.addEventListener("blur", () => {
    setTimeout(closeMenu, 120);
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
