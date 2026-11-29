/* Reusable Canvas Tasks view with one-click Work action */

function formatDue(item) {
  if (item.hours_until_due === null || item.hours_until_due === undefined) {
    return "No due date";
  }
  const h = Number(item.hours_until_due);
  if (h < 0) return `${Math.abs(Math.round(h / 24))}d overdue`;
  if (h < 24) return `Due in ${h.toFixed(1)}h`;
  return `Due in ${Math.round(h / 24)}d`;
}

export function TasksView({ tasks, syncing, onWorkTask, onNewChat, onSync }) {
  const shell = document.createElement("div");
  shell.className = "ss-tasks-shell page-enter";

  const topbar = document.createElement("div");
  topbar.className = "ss-topbar";

  const titleWrap = document.createElement("div");
  const title = document.createElement("h1");
  title.className = "ss-tasks-title";
  title.textContent = "Canvas Tasks";
  const sub = document.createElement("p");
  sub.className = "ss-tasks-sub";
  sub.textContent = "Pick any synced assignment to scaffold its workspace and work on it with StudySprite.";
  titleWrap.appendChild(title);
  titleWrap.appendChild(sub);
  topbar.appendChild(titleWrap);

  const actions = document.createElement("div");
  actions.className = "ss-topbar-actions";

  const newChatBtn = document.createElement("button");
  newChatBtn.type = "button";
  newChatBtn.className = "ss-btn";
  newChatBtn.textContent = "New Chat";
  newChatBtn.addEventListener("click", onNewChat);
  actions.appendChild(newChatBtn);
  topbar.appendChild(actions);

  shell.appendChild(topbar);

  if (!tasks.length) {
    const empty = document.createElement("div");
    empty.className = "ss-empty section-enter";
    empty.style.setProperty("--stagger", "1");

    const p = document.createElement("p");
    p.textContent = "No pending Canvas assignments found in local cache.";
    empty.appendChild(p);

    const syncBtn = document.createElement("button");
    syncBtn.type = "button";
    syncBtn.className = "ss-btn ss-btn-primary";
    syncBtn.disabled = Boolean(syncing);
    syncBtn.textContent = syncing ? "Syncing..." : "Sync Canvas";
    syncBtn.addEventListener("click", onSync);
    empty.appendChild(syncBtn);

    shell.appendChild(empty);
    return shell;
  }

  const list = document.createElement("div");
  list.className = "ss-tasks-list section-enter";
  list.style.setProperty("--stagger", "1");

  for (const item of tasks) {
    const row = document.createElement("div");
    row.className = "ss-task-card";

    const info = document.createElement("div");
    info.className = "ss-task-info";

    const name = document.createElement("div");
    name.className = "ss-task-name";
    name.textContent = item.assignment.name;
    info.appendChild(name);

    const pts =
      item.assignment.points_possible !== null && item.assignment.points_possible !== undefined
        ? `${item.assignment.points_possible} pts`
        : "Unweighted";
    const meta = document.createElement("div");
    meta.className = "ss-task-meta";
    meta.textContent = `${item.assignment.course_name || "Course"}  /  ${formatDue(item)}  /  ${pts}`;
    info.appendChild(meta);

    row.appendChild(info);

    const workBtn = document.createElement("button");
    workBtn.type = "button";
    workBtn.className = "ss-btn ss-btn-primary";
    workBtn.textContent = "Work";
    workBtn.addEventListener("click", () => onWorkTask(item));
    row.appendChild(workBtn);

    list.appendChild(row);
  }

  shell.appendChild(list);
  return shell;
}
