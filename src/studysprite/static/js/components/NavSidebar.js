/* Sidebar component: Title, Description, New Chat, Chats, Sync ONLY */

export function NavSidebar({
  chats,
  activeChatId,
  theme,
  syncing,
  syncNote,
  onNewChat,
  onSelectChat,
  onToggleTheme,
  onSync,
}) {
  const aside = document.createElement("aside");
  aside.className = "ss-sidebar";

  const top = document.createElement("div");
  top.className = "ss-sidebar-top";

  const brand = document.createElement("div");
  brand.className = "ss-brand";
  brand.innerHTML = `
    <p class="ss-brand-title">StudySprite</p>
    <p class="ss-brand-sub">Canvas Personal Agent</p>
  `;
  top.appendChild(brand);

  const newChatBtn = document.createElement("button");
  newChatBtn.type = "button";
  newChatBtn.className = "ss-btn ss-new-chat-btn";
  newChatBtn.textContent = "New Chat";
  newChatBtn.addEventListener("click", onNewChat);
  top.appendChild(newChatBtn);

  const chatsSection = document.createElement("div");
  chatsSection.className = "ss-chats-section";

  const label = document.createElement("div");
  label.className = "ss-chats-label";
  label.textContent = "Chats";
  chatsSection.appendChild(label);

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
      btn.textContent = chat.title;
      if (chat.id === activeChatId) {
        btn.setAttribute("aria-current", "page");
      }
      btn.addEventListener("click", () => onSelectChat(chat.id));
      list.appendChild(btn);
    }
  }

  chatsSection.appendChild(list);
  top.appendChild(chatsSection);
  aside.appendChild(top);

  const footer = document.createElement("div");
  footer.className = "ss-sidebar-footer";

  const themeBtn = document.createElement("button");
  themeBtn.type = "button";
  themeBtn.className = "ss-btn";
  themeBtn.textContent = theme === "dark" ? "Light mode" : "Dark mode";
  themeBtn.addEventListener("click", onToggleTheme);
  footer.appendChild(themeBtn);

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
  return aside;
}
