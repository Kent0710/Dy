/* Sidebar component: Title, Description, Chats, Sync ONLY */

export const CHAT_ICON_SVG =
  '<svg class="ss-chat-nav-icon" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 3.5h11a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H6.5l-3 2.5v-2.5h-1a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z"/></svg>';

export const TASK_ICON_SVG =
  '<svg class="ss-chat-nav-icon" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" rx="2"/><path d="M5.5 8.2l1.8 1.8 3.4-3.6"/></svg>';

const HOME_ICON_SVG =
  '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 7.2 8 2.5l5.5 4.7v6a1 1 0 0 1-1 1h-3v-4h-3v4h-3a1 1 0 0 1-1-1z"/></svg>';

const SIDEBAR_ICON_SVG =
  '<svg class="ss-sidebar-toggle-icon" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2.5" width="12" height="11" rx="2"/><line class="ss-sidebar-icon-bar" x1="6" y1="2.5" x2="6" y2="13.5"/><path class="ss-sidebar-icon-arrow" d="M8.8 6.3 10.6 8l-1.8 1.7"/></svg>';

export function NavSidebar({
  route,
  chats,
  activeChatId,
  syncing,
  syncNote,
  onSelectChat,
  onSync,
  onGoHome,
  onOpenTasks,
  onNewChat,
}) {
  const frag = document.createDocumentFragment();

  const aside = document.createElement("aside");
  aside.className = "ss-sidebar";

  const scrim = document.createElement("div");
  scrim.className = "ss-sidebar-scrim";

  const desktopReopenBtn = document.createElement("button");
  desktopReopenBtn.type = "button";
  desktopReopenBtn.className = "ss-btn ss-btn-icon ss-sidebar-toggle ss-sidebar-reopen";
  desktopReopenBtn.setAttribute("aria-label", "Open sidebar");
  desktopReopenBtn.title = "Open sidebar";
  desktopReopenBtn.innerHTML = SIDEBAR_ICON_SVG;
  desktopReopenBtn.addEventListener("click", () => {
    const layout = aside.closest(".ss-layout");
    if (layout) layout.classList.remove("is-sidebar-collapsed");
  });

  const mobileHeader = document.createElement("header");
  mobileHeader.className = "ss-mobile-header";

  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = "ss-btn ss-btn-icon ss-sidebar-toggle";
  toggleBtn.setAttribute("aria-label", "Toggle chats sidebar");
  toggleBtn.setAttribute("aria-expanded", "false");
  toggleBtn.innerHTML = SIDEBAR_ICON_SVG;

  let isOpen = false;
  function setOpen(next) {
    isOpen = Boolean(next);
    aside.classList.toggle("is-open", isOpen);
    scrim.classList.toggle("is-open", isOpen);
    toggleBtn.classList.toggle("is-open", isOpen);
    toggleBtn.setAttribute("aria-expanded", String(isOpen));
  }

  toggleBtn.addEventListener("click", () => setOpen(!isOpen));
  scrim.addEventListener("click", () => setOpen(false));
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && isOpen) setOpen(false);
    },
    { passive: true }
  );

  mobileHeader.appendChild(toggleBtn);

  const mobileBrand = document.createElement("button");
  mobileBrand.type = "button";
  mobileBrand.className = "ss-mobile-header-brand";
  mobileBrand.setAttribute("aria-label", "StudySprite Home");
  mobileBrand.textContent = "StudySprite";
  mobileBrand.addEventListener("click", onGoHome);
  mobileHeader.appendChild(mobileBrand);

  const mobileActions = document.createElement("div");
  mobileActions.className = "ss-mobile-header-actions";

  if (route !== "home") {
    const homeBtn = document.createElement("button");
    homeBtn.type = "button";
    homeBtn.className = "ss-btn ss-btn-icon";
    homeBtn.setAttribute("aria-label", "Home");
    homeBtn.title = "Home";
    homeBtn.innerHTML = HOME_ICON_SVG;
    homeBtn.addEventListener("click", onGoHome);
    mobileActions.appendChild(homeBtn);
  }

  mobileHeader.appendChild(mobileActions);

  const top = document.createElement("div");
  top.className = "ss-sidebar-top";

  const brandRow = document.createElement("div");
  brandRow.className = "ss-brand-row";

  const brand = document.createElement("button");
  brand.type = "button";
  brand.className = "ss-brand";
  brand.setAttribute("aria-label", "StudySprite Home");
  brand.innerHTML = `
    <span class="ss-brand-title">StudySprite</span>
    <span class="ss-brand-sub">Canvas Personal Agent</span>
  `;
  brand.addEventListener("click", () => {
    setOpen(false);
    onGoHome();
  });
  brandRow.appendChild(brand);

  const drawerCloseBtn = document.createElement("button");
  drawerCloseBtn.type = "button";
  drawerCloseBtn.className = "ss-btn ss-btn-icon ss-sidebar-toggle ss-drawer-close is-open";
  drawerCloseBtn.setAttribute("aria-label", "Toggle chats sidebar");
  drawerCloseBtn.innerHTML = SIDEBAR_ICON_SVG;
  drawerCloseBtn.addEventListener("click", () => {
    if (window.innerWidth <= 768) {
      setOpen(false);
    } else {
      const layout = aside.closest(".ss-layout");
      if (layout) layout.classList.toggle("is-sidebar-collapsed");
    }
  });
  brandRow.appendChild(drawerCloseBtn);

  top.appendChild(brandRow);

  const navActions = document.createElement("div");
  navActions.className = "ss-sidebar-actions";

  const homeNavBtn = document.createElement("button");
  homeNavBtn.type = "button";
  homeNavBtn.className = "ss-btn ss-sidebar-action-btn";
  homeNavBtn.innerHTML = `${HOME_ICON_SVG}<span>Home</span>`;
  homeNavBtn.addEventListener("click", () => {
    setOpen(false);
    onGoHome();
  });

  const newChatNavBtn = document.createElement("button");
  newChatNavBtn.type = "button";
  newChatNavBtn.className = "ss-btn ss-sidebar-action-btn";
  newChatNavBtn.innerHTML = `${CHAT_ICON_SVG}<span>New Chat</span>`;
  newChatNavBtn.addEventListener("click", () => {
    setOpen(false);
    onNewChat();
  });

  const tasksNavBtn = document.createElement("button");
  tasksNavBtn.type = "button";
  tasksNavBtn.className = "ss-btn ss-sidebar-action-btn";
  tasksNavBtn.innerHTML = `${TASK_ICON_SVG}<span>Tasks</span>`;
  tasksNavBtn.addEventListener("click", () => {
    setOpen(false);
    onOpenTasks();
  });

  navActions.appendChild(homeNavBtn);
  navActions.appendChild(newChatNavBtn);
  navActions.appendChild(tasksNavBtn);
  top.appendChild(navActions);

  const chatsSection = document.createElement("div");
  chatsSection.className = "ss-sidebar-group ss-sidebar-group-grow";

  const chatsLabel = document.createElement("div");
  chatsLabel.className = "ss-chats-label";
  chatsLabel.textContent = "Chats";
  chatsSection.appendChild(chatsLabel);

  const list = document.createElement("nav");
  list.className = "ss-chats-list";
  list.setAttribute("aria-label", "Chats");

  if (!chats.length) {
    const empty = document.createElement("div");
    empty.className = "ss-chats-empty";
    empty.textContent = "No chats yet";
    list.appendChild(empty);
  } else {
    for (const chat of chats) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ss-chat-nav-item";
      const isTask = String(chat.id || "").startsWith("task-");
      btn.innerHTML = isTask ? TASK_ICON_SVG : CHAT_ICON_SVG;
      const textSpan = document.createElement("span");
      textSpan.className = "ss-chat-nav-text";
      textSpan.textContent = chat.title;
      btn.appendChild(textSpan);
      if (route === "chat" && chat.id === activeChatId) {
        btn.setAttribute("aria-current", "page");
      }
      btn.addEventListener("click", () => {
        setOpen(false);
        onSelectChat(chat.id);
      });
      list.appendChild(btn);
    }
  }

  chatsSection.appendChild(list);
  top.appendChild(chatsSection);
  aside.appendChild(top);

  const footer = document.createElement("div");
  footer.className = "ss-sidebar-footer";

  const syncBtn = document.createElement("button");
  syncBtn.type = "button";
  syncBtn.className = "ss-btn";
  syncBtn.disabled = Boolean(syncing);
  syncBtn.textContent = syncing ? "Syncing..." : "Sync";
  syncBtn.addEventListener("click", onSync);
  footer.appendChild(syncBtn);

  if (syncNote) {
    const caption = document.createElement("div");
    caption.className = "ss-meta-caption";
    caption.textContent = syncNote;
    footer.appendChild(caption);
  }

  aside.appendChild(footer);

  frag.appendChild(mobileHeader);
  frag.appendChild(desktopReopenBtn);
  frag.appendChild(scrim);
  frag.appendChild(aside);
  return frag;
}
