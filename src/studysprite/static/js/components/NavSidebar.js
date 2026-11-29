/* Sidebar component: Title, Description, Chats, Sync ONLY */

export function NavSidebar({
  route,
  chats,
  activeChatId,
  syncing,
  syncNote,
  onSelectChat,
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
      btn.textContent = chat.title;
      if (route === "chat" && chat.id === activeChatId) {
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
