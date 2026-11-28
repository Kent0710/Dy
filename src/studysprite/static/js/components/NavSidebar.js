/* Reusable responsive navigation sidebar / mobile top bar */

const NAV_ITEMS = [
  { id: "overview", label: "Overview" },
  { id: "assignments", label: "Assignments" },
  { id: "assistant", label: "Assistant" },
  { id: "system", label: "System" },
];

export function NavSidebar({ activeRoute, syncing, syncNote, onNavigate, onSync }) {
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

  const nav = document.createElement("nav");
  nav.className = "ss-nav";
  nav.setAttribute("aria-label", "Primary");

  for (const item of NAV_ITEMS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ss-nav-item";
    btn.textContent = item.label;
    if (activeRoute === item.id || (activeRoute === "workspace" && item.id === "assignments")) {
      btn.setAttribute("aria-current", "page");
    }
    btn.addEventListener("click", () => onNavigate(item.id));
    nav.appendChild(btn);
  }
  top.appendChild(nav);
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
