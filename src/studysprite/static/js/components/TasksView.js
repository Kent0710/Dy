/* Reusable Canvas Tasks view with full-width Search, left-aligned filters, and per-task Status toggle */

function formatDue(item) {
  if (item.assignment.has_submitted) return "Submitted";
  if (item.hours_until_due === null || item.hours_until_due === undefined) {
    return "No due date";
  }
  const h = Number(item.hours_until_due);
  if (h < 0) return `${Math.abs(Math.round(h / 24))}d overdue`;
  if (h < 24) return `Due in ${h.toFixed(1)}h`;
  return `Due in ${Math.round(h / 24)}d`;
}

function getEffectiveStatus(item) {
  if (item.assignment.task_status && item.assignment.task_status !== "pending") {
    return item.assignment.task_status;
  }
  return item.assignment.has_submitted ? "done" : "pending";
}

export function TasksView({
  tasks,
  courses,
  syncing,
  onWorkTask,
  onStatusChange,
  onNewChat,
  onBack,
  onSync,
}) {
  const shell = document.createElement("div");
  shell.className = "ss-tasks-shell page-enter";

  const filterState = {
    query: "",
    course: "all",
    sort: "priority",
    status: "pending",
  };

  const topbar = document.createElement("div");
  topbar.className = "ss-topbar";

  const titleWrap = document.createElement("div");
  const title = document.createElement("h1");
  title.className = "ss-tasks-title";
  title.textContent = "Canvas Tasks";
  const sub = document.createElement("p");
  sub.className = "ss-tasks-sub";
  sub.textContent = "Search, filter, update status, and click Work to tackle any assignment.";
  titleWrap.appendChild(title);
  titleWrap.appendChild(sub);
  topbar.appendChild(titleWrap);

  const actions = document.createElement("div");
  actions.className = "ss-topbar-actions";

  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "ss-btn";
  backBtn.textContent = "Back";
  backBtn.addEventListener("click", onBack);

  const newChatBtn = document.createElement("button");
  newChatBtn.type = "button";
  newChatBtn.className = "ss-btn";
  newChatBtn.textContent = "New Chat";
  newChatBtn.addEventListener("click", onNewChat);

  actions.appendChild(backBtn);
  actions.appendChild(newChatBtn);
  topbar.appendChild(actions);
  shell.appendChild(topbar);

  // Row 1: Full-width Search. Row 2: Left-aligned Filter, Sort, Status.
  const controls = document.createElement("div");
  controls.className = "ss-tasks-controls section-enter";
  controls.style.setProperty("--stagger", "1");

  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.className = "ss-control-input ss-control-search";
  searchInput.placeholder = "Search tasks or courses...";

  const filterRow = document.createElement("div");
  filterRow.className = "ss-tasks-filter-row";

  const courseSelect = document.createElement("select");
  courseSelect.className = "ss-control-select";
  courseSelect.setAttribute("aria-label", "Filter by course");
  const allCourseOpt = document.createElement("option");
  allCourseOpt.value = "all";
  allCourseOpt.textContent = "All courses";
  courseSelect.appendChild(allCourseOpt);
  for (const c of courses || []) {
    const opt = document.createElement("option");
    opt.value = String(c.id);
    opt.textContent = c.name;
    courseSelect.appendChild(opt);
  }

  const sortSelect = document.createElement("select");
  sortSelect.className = "ss-control-select";
  sortSelect.setAttribute("aria-label", "Sort tasks");
  sortSelect.innerHTML = `
    <option value="priority">Sort: Priority</option>
    <option value="due">Sort: Due soonest</option>
    <option value="points">Sort: Highest points</option>
    <option value="name">Sort: Name</option>
  `;

  const statusSelect = document.createElement("select");
  statusSelect.className = "ss-control-select";
  statusSelect.setAttribute("aria-label", "Filter by status");
  statusSelect.innerHTML = `
    <option value="pending">Status: Pending</option>
    <option value="in_progress">Status: In Progress</option>
    <option value="done">Status: Done</option>
    <option value="all">Status: All</option>
  `;

  filterRow.appendChild(courseSelect);
  filterRow.appendChild(sortSelect);
  filterRow.appendChild(statusSelect);

  controls.appendChild(searchInput);
  controls.appendChild(filterRow);
  shell.appendChild(controls);

  const listWrap = document.createElement("div");
  listWrap.className = "ss-tasks-list-wrap section-enter";
  listWrap.style.setProperty("--stagger", "2");
  shell.appendChild(listWrap);

  function renderList() {
    listWrap.innerHTML = "";
    const q = filterState.query.trim().toLowerCase();

    let filtered = tasks.filter((item) => {
      const eff = getEffectiveStatus(item);
      if (filterState.status !== "all" && eff !== filterState.status) return false;
      if (filterState.course !== "all" && String(item.assignment.course_id) !== filterState.course) {
        return false;
      }
      if (q) {
        const hay = `${item.assignment.name} ${item.assignment.course_name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered = [...filtered].sort((a, b) => {
      if (filterState.sort === "due") {
        return (a.hours_until_due ?? 1e9) - (b.hours_until_due ?? 1e9);
      }
      if (filterState.sort === "points") {
        return (b.assignment.points_possible ?? -1) - (a.assignment.points_possible ?? -1);
      }
      if (filterState.sort === "name") {
        return a.assignment.name.localeCompare(b.assignment.name);
      }
      return b.priority_score - a.priority_score;
    });

    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "ss-empty message-enter";
      const p = document.createElement("p");
      p.textContent = tasks.length
        ? "No tasks match your current filters."
        : "No Canvas assignments found in local cache.";
      empty.appendChild(p);
      if (!tasks.length) {
        const syncBtn = document.createElement("button");
        syncBtn.type = "button";
        syncBtn.className = "ss-btn ss-btn-primary";
        syncBtn.disabled = Boolean(syncing);
        syncBtn.textContent = syncing ? "Syncing..." : "Sync Canvas";
        syncBtn.addEventListener("click", onSync);
        empty.appendChild(syncBtn);
      }
      listWrap.appendChild(empty);
      return;
    }

    const list = document.createElement("div");
    list.className = "ss-tasks-list";

    filtered.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "ss-task-card section-enter";
      row.style.setProperty("--stagger", String(Math.min(idx, 8)));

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

      const rowActions = document.createElement("div");
      rowActions.className = "ss-task-actions";

      const rowStatus = document.createElement("select");
      rowStatus.className = "ss-control-select ss-task-status-select";
      rowStatus.setAttribute("aria-label", `Status for ${item.assignment.name}`);
      rowStatus.innerHTML = `
        <option value="pending">Pending</option>
        <option value="in_progress">In Progress</option>
        <option value="done">Done</option>
      `;
      rowStatus.value = getEffectiveStatus(item);
      rowStatus.addEventListener("change", async (e) => {
        const nextStatus = e.target.value;
        item.assignment.task_status = nextStatus;
        await onStatusChange(item.assignment.id, nextStatus);
        renderList();
      });

      const workBtn = document.createElement("button");
      workBtn.type = "button";
      workBtn.className = "ss-btn ss-btn-primary";
      workBtn.textContent = "Work";
      workBtn.addEventListener("click", () => onWorkTask(item));

      rowActions.appendChild(rowStatus);
      rowActions.appendChild(workBtn);
      row.appendChild(rowActions);

      list.appendChild(row);
    });

    listWrap.appendChild(list);
  }

  searchInput.addEventListener("input", (e) => {
    filterState.query = e.target.value;
    renderList();
  });
  courseSelect.addEventListener("change", (e) => {
    filterState.course = e.target.value;
    renderList();
  });
  sortSelect.addEventListener("change", (e) => {
    filterState.sort = e.target.value;
    renderList();
  });
  statusSelect.addEventListener("change", (e) => {
    filterState.status = e.target.value;
    renderList();
  });

  renderList();
  return shell;
}
