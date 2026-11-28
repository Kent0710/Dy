/* Reusable responsive navigation sidebar (Chat-first, zero icons/badges/circles) */

const NAV_ITEMS = [
  { id: "chat", label: "Chat" },
  { id: "assignments", label: "Assignments" },
  { id: "system", label: "System" },
];

export function NavSidebar({
  activeRoute,
  workspaces,
  activeWorkspaceSlug,
  syncing,
  syncNote,
  onNewChat,
  onNavigate,
  onOpenWorkspace,
  onSync,
}) {
  const aside = document.createElement("aside");
  aside.className = "ss-sidebar";

  const top = document.createElement("div");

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

  const nav = document.createElement("nav");
  nav.className = "ss-nav";
  nav.setAttribute("aria-label", "Primary");

  for (const item of NAV_ITEMS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ss-nav-item";
    btn.textContent = item.label;
    if (activeRoute === item.id) {
      btn.setAttribute("aria-current", "page");
    }
    btn.addEventListener("click", () => onNavigate(item.id));
    nav.appendChild(btn);
  }
  top.appendChild(nav);

  if (workspaces && workspaces.length > 0) {
    const wsBlock = document.createElement("div");
    wsBlock.className = "ss-sidebar-section";

    const wsLabel = document.createElement("div");
    wsLabel.className = "ss-sidebar-label";
    wsLabel.textContent = "Workspaces";
    wsBlock.appendChild(wsLabel);

    for (const item of workspaces.slice(0, 6)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ss-nav-item ss-nav-item-sub";
      btn.textContent = item.assignment.name;
      if (activeRoute === "workspace" && activeWorkspaceSlug === item.assignment_slug) {
        btn.setAttribute("aria-current", "page");
      }
      btn.addEventListener("click", () => onOpenWorkspace(item));
      wsBlock.appendChild(btn);
    }
    top.appendChild(wsBlock);
  }

  aside.appendChild(top);

  const footer = document.createElement("div");
  footer.className = "ss-sidebar-footer";

  const syncBtn = document.createElement("button");
  syncBtn.type = "button";
  syncBtn.className = "ss-btn";
  syncBtn.disabled = Boolean(syncing);
  syncBtn.textContent = syncing ? "Syncing Canvas..." : "Sync Canvas";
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
