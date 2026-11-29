/* Reusable Canvas Tasks view with List & Drag-and-Drop Kanban views + GlassDropdowns */

const V = new URL(import.meta.url).search;
const { GlassDropdown } = await import(`./GlassDropdown.js${V}`);

const KANBAN_COLUMNS = [
  { key: "pending", label: "Pending" },
  { key: "in_progress", label: "In Progress" },
  { key: "done", label: "Done" },
];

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

function getActionLabel(status) {
  if (status === "done") return "Review";
  if (status === "in_progress") return "Continue";
  return "Work";
}

function formatTitleBreaks(text) {
  return String(text || "").replace(/_/g, "_\u200B");
}

function getCleanDescription(assignment) {
  const raw = assignment.description_text || assignment.description || "";
  if (!raw.trim()) return "No additional Canvas description provided.";
  if (!raw.includes("<")) return raw.trim();
  const doc = new DOMParser().parseFromString(raw, "text/html");
  return (doc.body.textContent || "").replace(/\s+\n/g, "\n").trim() || "No additional Canvas description provided.";
}

function appendPageHeader(shell, { titleText, subtitleText }) {
  const topbar = document.createElement("div");
  topbar.className = "ss-topbar";

  const titleWrap = document.createElement("div");
  const title = document.createElement("h1");
  title.className = "ss-tasks-title";
  title.textContent = formatTitleBreaks(titleText);
  const sub = document.createElement("p");
  sub.className = "ss-tasks-sub";
  sub.textContent = subtitleText;
  titleWrap.appendChild(title);
  titleWrap.appendChild(sub);
  topbar.appendChild(titleWrap);

  shell.appendChild(topbar);
}

export function TasksView({
  tasks,
  courses,
  selectedCourseId,
  syncing,
  onSelectCourse,
  onWorkTask,
  onStatusChange,
  onNewChat,
  onBack,
  onSync,
}) {
  const shell = document.createElement("div");
  shell.className = "ss-tasks-shell page-enter";

  const courseCardDefs = [
    { id: "all", name: "All courses" },
    ...(courses || []).map((c) => ({ id: String(c.id), name: c.name })),
  ];

  // Page 1: Courses Directory (Search courses -> Course cards -> click navigates to Course Tasks page)
  if (!selectedCourseId) {
    let courseQuery = "";

    appendPageHeader(shell, {
      titleText: "Task Courses",
      subtitleText: "Search and select a course to open its tasks.",
      onHome: onBack,
      onNewChat,
    });

    const controls = document.createElement("div");
    controls.className = "ss-tasks-controls section-enter";
    controls.style.setProperty("--stagger", "1");

    const searchLabel = document.createElement("label");
    searchLabel.className = "ss-control-label";
    searchLabel.htmlFor = "ss-course-search-input";
    searchLabel.textContent = "Search courses";

    const searchInput = document.createElement("input");
    searchInput.id = "ss-course-search-input";
    searchInput.type = "search";
    searchInput.className = "ss-control-input ss-control-search";
    searchInput.placeholder = "Search courses...";
    controls.appendChild(searchLabel);
    controls.appendChild(searchInput);
    shell.appendChild(controls);

    const coursesWrap = document.createElement("div");
    coursesWrap.className = "section-enter";
    coursesWrap.style.setProperty("--stagger", "2");
    shell.appendChild(coursesWrap);

    function renderCourseCards() {
      coursesWrap.innerHTML = "";
      const q = courseQuery.trim().toLowerCase();
      const visibleCourses = courseCardDefs.filter((c) => !q || c.name.toLowerCase().includes(q));

      if (!visibleCourses.length) {
        const empty = document.createElement("div");
        empty.className = "ss-empty-state";
        empty.textContent = courses?.length
          ? "No courses match your search."
          : "No synced courses yet. Click Sync Canvas in the sidebar.";
        coursesWrap.appendChild(empty);
        return;
      }

      const grid = document.createElement("div");
      grid.className = "ss-course-cards";

      for (const c of visibleCourses) {
        const count =
          c.id === "all"
            ? tasks.length
            : tasks.filter((t) => String(t.assignment.course_id) === c.id).length;
        const pendingCount =
          c.id === "all"
            ? tasks.filter((t) => getEffectiveStatus(t) !== "done").length
            : tasks.filter(
                (t) => String(t.assignment.course_id) === c.id && getEffectiveStatus(t) !== "done"
              ).length;

        const card = document.createElement("button");
        card.type = "button";
        card.className = "ss-course-card";

        const nameEl = document.createElement("div");
        nameEl.className = "ss-course-card-name";
        nameEl.textContent = formatTitleBreaks(c.name);
        card.appendChild(nameEl);

        const metaEl = document.createElement("div");
        metaEl.className = "ss-course-card-meta";
        metaEl.textContent = `${pendingCount} open / ${count} total`;
        card.appendChild(metaEl);

        card.addEventListener("click", () => onSelectCourse(c.id));
        grid.appendChild(card);
      }

      coursesWrap.appendChild(grid);
    }

    searchInput.addEventListener("input", () => {
      courseQuery = searchInput.value;
      renderCourseCards();
    });

    renderCourseCards();
    return shell;
  }

  // Page 2: Selected Course Tasks View (List & Kanban)
  const selectedCourse = courseCardDefs.find((c) => String(c.id) === String(selectedCourseId));
  const selectedCourseName = selectedCourse ? selectedCourse.name : "Course Tasks";

  const filterState = {
    view: "list", // "list" | "kanban"
    query: "",
    course: String(selectedCourseId),
    sort: "due",
    status: "all",
  };

  let draggedAssignmentId = null;

  appendPageHeader(shell, {
    titleText: selectedCourseName,
    subtitleText: "Search, filter, drag between statuses in Kanban, or click Work.",
    onHome: onBack,
    onCourses: () => onSelectCourse(null),
    onNewChat,
  });

  // Row 1: Full-width Search. Row 2: Left-aligned Sort & Status dropdowns + List/Kanban toggle.
  const controls = document.createElement("div");
  controls.className = "ss-tasks-controls section-enter";
  controls.style.setProperty("--stagger", "1");

  const searchLabel = document.createElement("label");
  searchLabel.className = "ss-control-label";
  searchLabel.htmlFor = "ss-task-search-input";
  searchLabel.textContent = "Search tasks";

  const searchInput = document.createElement("input");
  searchInput.id = "ss-task-search-input";
  searchInput.type = "search";
  searchInput.className = "ss-control-input ss-control-search";
  searchInput.placeholder =
    selectedCourseId === "all" ? "Search tasks or courses..." : "Search tasks...";

  const filterRow = document.createElement("div");
  filterRow.className = "ss-tasks-filter-row";

  const sortDropdown = GlassDropdown({
    value: filterState.sort,
    labelPrefix: "Sort: ",
    options: [
      { value: "due", label: "Due soonest" },
      { value: "points", label: "Highest points" },
      { value: "name", label: "Name" },
    ],
    ariaLabel: "Sort tasks",
    onChange: (val) => {
      filterState.sort = val;
      renderContent();
    },
  });

  const statusDropdown = GlassDropdown({
    value: filterState.status,
    labelPrefix: "Status: ",
    options: [
      { value: "all", label: "All" },
      { value: "pending", label: "Pending" },
      { value: "in_progress", label: "In Progress" },
      { value: "done", label: "Done" },
    ],
    ariaLabel: "Filter by status",
    onChange: (val) => {
      filterState.status = val;
      renderContent();
    },
  });

  const viewToggle = document.createElement("div");
  viewToggle.className = "ss-segmented";
  viewToggle.setAttribute("role", "group");
  viewToggle.setAttribute("aria-label", "Task view mode");

  const listModeBtn = document.createElement("button");
  listModeBtn.type = "button";
  listModeBtn.className = "ss-segmented-btn";
  listModeBtn.textContent = "List";

  const kanbanModeBtn = document.createElement("button");
  kanbanModeBtn.type = "button";
  kanbanModeBtn.className = "ss-segmented-btn";
  kanbanModeBtn.textContent = "Kanban";

  function syncViewButtons() {
    listModeBtn.setAttribute("aria-pressed", String(filterState.view === "list"));
    kanbanModeBtn.setAttribute("aria-pressed", String(filterState.view === "kanban"));
    sortDropdown.style.display = filterState.view === "kanban" ? "none" : "inline-block";
    statusDropdown.style.display = filterState.view === "kanban" ? "none" : "inline-block";
    shell.classList.toggle("ss-tasks-shell-wide", filterState.view === "kanban");
  }

  listModeBtn.addEventListener("click", () => {
    if (filterState.view === "list") return;
    filterState.view = "list";
    syncViewButtons();
    renderContent();
  });
  kanbanModeBtn.addEventListener("click", () => {
    if (filterState.view === "kanban") return;
    filterState.view = "kanban";
    syncViewButtons();
    renderContent();
  });

  viewToggle.appendChild(listModeBtn);
  viewToggle.appendChild(kanbanModeBtn);

  filterRow.appendChild(sortDropdown);
  filterRow.appendChild(statusDropdown);
  filterRow.appendChild(viewToggle);

  controls.appendChild(searchLabel);
  controls.appendChild(searchInput);
  controls.appendChild(filterRow);
  shell.appendChild(controls);

  const listWrap = document.createElement("div");
  listWrap.className = "ss-tasks-list-wrap section-enter";
  listWrap.style.setProperty("--stagger", "3");
  shell.appendChild(listWrap);

  function getFilteredSorted(ignoreStatus = false) {
    const q = filterState.query.trim().toLowerCase();
    const filtered = tasks.filter((item) => {
      const eff = getEffectiveStatus(item);
      if (!ignoreStatus && filterState.status !== "all" && eff !== filterState.status) {
        return false;
      }
      if (filterState.course !== "all" && String(item.assignment.course_id) !== filterState.course) {
        return false;
      }
      if (q) {
        const hay = `${item.assignment.name} ${item.assignment.course_name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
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
  }

  function renderEmpty(msg) {
    const empty = document.createElement("div");
    empty.className = "ss-empty message-enter";
    const p = document.createElement("p");
    p.textContent = msg;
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
  }

  function openTaskDialog(item) {
    const effStatus = getEffectiveStatus(item);
    const statusLabel = KANBAN_COLUMNS.find((c) => c.key === effStatus)?.label || "Pending";
    const pts =
      item.assignment.points_possible !== null && item.assignment.points_possible !== undefined
        ? `${item.assignment.points_possible} pts`
        : "Unweighted";

    const backdrop = document.createElement("div");
    backdrop.className = "ss-dialog-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");

    const card = document.createElement("div");
    card.className = "ss-dialog-card";

    const header = document.createElement("div");
    header.className = "ss-dialog-header";

    const titleEl = document.createElement("h2");
    titleEl.className = "ss-dialog-title";
    titleEl.textContent = formatTitleBreaks(item.assignment.name);
    header.appendChild(titleEl);

    const metaEl = document.createElement("div");
    metaEl.className = "ss-dialog-meta";
    metaEl.textContent = `${item.assignment.course_name || "Course"}  /  ${formatDue(item)}  /  ${pts}  /  ${statusLabel}`;
    header.appendChild(metaEl);
    card.appendChild(header);

    const bodyEl = document.createElement("div");
    bodyEl.className = "ss-dialog-body";
    bodyEl.textContent = getCleanDescription(item.assignment);
    card.appendChild(bodyEl);

    const footer = document.createElement("div");
    footer.className = "ss-dialog-footer";

    if (item.assignment.html_url) {
      const linkBtn = document.createElement("a");
      linkBtn.className = "ss-btn ss-dialog-link";
      linkBtn.href = item.assignment.html_url;
      linkBtn.target = "_blank";
      linkBtn.rel = "noopener noreferrer";
      linkBtn.textContent = "Open in Canvas";
      footer.appendChild(linkBtn);
    }

    const footerRight = document.createElement("div");
    footerRight.className = "ss-dialog-footer-actions";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "ss-btn";
    closeBtn.textContent = "Close";

    const workBtn = document.createElement("button");
    workBtn.type = "button";
    workBtn.className = effStatus === "pending" ? "ss-btn ss-btn-primary" : "ss-btn";
    workBtn.textContent = getActionLabel(effStatus);

    footerRight.appendChild(closeBtn);
    footerRight.appendChild(workBtn);
    footer.appendChild(footerRight);
    card.appendChild(footer);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);

    requestAnimationFrame(() => {
      backdrop.classList.add("is-open");
    });

    let closing = false;
    function closeDialog(afterClose) {
      if (closing) return;
      closing = true;
      backdrop.classList.remove("is-open");
      backdrop.classList.add("is-closing");
      document.removeEventListener("keydown", onKeyDown);
      setTimeout(() => {
        backdrop.remove();
        if (afterClose) afterClose();
      }, 220);
    }

    function onKeyDown(e) {
      if (e.key === "Escape") closeDialog();
    }

    document.addEventListener("keydown", onKeyDown);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeDialog();
    });
    closeBtn.addEventListener("click", () => closeDialog());
    workBtn.addEventListener("click", () => closeDialog(() => onWorkTask(item)));
  }

  function renderListView() {
    const filtered = getFilteredSorted(false);
    if (!filtered.length) {
      renderEmpty(
        tasks.length ? "No tasks match your current filters." : "No Canvas assignments found in local cache."
      );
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

      const effStatus = getEffectiveStatus(item);
      const rowStatusDropdown = GlassDropdown({
        value: effStatus,
        align: "right",
        options: KANBAN_COLUMNS.map((c) => ({ value: c.key, label: c.label })),
        ariaLabel: `Status for ${item.assignment.name}`,
        onChange: async (nextStatus) => {
          item.assignment.task_status = nextStatus;
          await onStatusChange(item.assignment.id, nextStatus);
          renderContent();
        },
      });

      const workBtn = document.createElement("button");
      workBtn.type = "button";
      workBtn.className = effStatus === "pending" ? "ss-btn ss-btn-primary" : "ss-btn";
      workBtn.textContent = getActionLabel(effStatus);
      workBtn.addEventListener("click", () => onWorkTask(item));

      rowActions.appendChild(rowStatusDropdown);
      rowActions.appendChild(workBtn);
      row.appendChild(rowActions);

      row.addEventListener("click", (e) => {
        if (e.target.closest(".ss-task-actions")) return;
        openTaskDialog(item);
      });

      list.appendChild(row);
    });

    listWrap.appendChild(list);
  }

  function renderKanbanView() {
    const items = getFilteredSorted(true);
    if (!tasks.length) {
      renderEmpty("No Canvas assignments found in local cache.");
      return;
    }

    const board = document.createElement("div");
    board.className = "ss-kanban-board page-enter";
    let firstMatchCol = null;

    for (const col of KANBAN_COLUMNS) {
      const colItems = items.filter((i) => getEffectiveStatus(i) === col.key);

      const colEl = document.createElement("div");
      colEl.className = "ss-kanban-col";
      colEl.dataset.status = col.key;
      if (colItems.length > 0 && !firstMatchCol) {
        firstMatchCol = colEl;
      }

      const header = document.createElement("div");
      header.className = "ss-kanban-col-header";
      header.textContent = `${col.label} (${colItems.length})`;
      colEl.appendChild(header);

      const dropZone = document.createElement("div");
      dropZone.className = "ss-kanban-cards";

      colEl.addEventListener("dragover", (e) => {
        e.preventDefault();
        colEl.classList.add("is-drag-over");
      });
      colEl.addEventListener("dragleave", (e) => {
        if (!colEl.contains(e.relatedTarget)) {
          colEl.classList.remove("is-drag-over");
        }
      });
      colEl.addEventListener("drop", async (e) => {
        e.preventDefault();
        colEl.classList.remove("is-drag-over");
        const rawId = e.dataTransfer?.getData("text/plain") || draggedAssignmentId;
        const assignmentId = Number(rawId);
        if (!assignmentId) return;
        const target = tasks.find((t) => t.assignment.id === assignmentId);
        if (!target || getEffectiveStatus(target) === col.key) return;
        target.assignment.task_status = col.key;
        renderContent();
        await onStatusChange(assignmentId, col.key);
      });

      if (!colItems.length) {
        const emptyCol = document.createElement("div");
        emptyCol.className = "ss-kanban-empty";
        emptyCol.textContent = "Drop task here";
        dropZone.appendChild(emptyCol);
      } else {
        for (const item of colItems) {
          const card = document.createElement("div");
          card.className = "ss-kanban-card";
          card.draggable = true;

          card.addEventListener("dragstart", (e) => {
            draggedAssignmentId = String(item.assignment.id);
            e.dataTransfer?.setData("text/plain", draggedAssignmentId);
            card.classList.add("is-dragging");
          });
          card.addEventListener("dragend", () => {
            draggedAssignmentId = null;
            card.classList.remove("is-dragging");
          });

          const titleEl = document.createElement("div");
          titleEl.className = "ss-kanban-card-title";
          titleEl.textContent = item.assignment.name;
          card.appendChild(titleEl);

          const pts =
            item.assignment.points_possible !== null && item.assignment.points_possible !== undefined
              ? `${item.assignment.points_possible} pts`
              : "Unweighted";
          const metaEl = document.createElement("div");
          metaEl.className = "ss-task-meta";
          metaEl.textContent = `${item.assignment.course_name || "Course"}  /  ${formatDue(item)}  /  ${pts}`;
          card.appendChild(metaEl);

          const footerEl = document.createElement("div");
          footerEl.className = "ss-kanban-card-footer";
          const workBtn = document.createElement("button");
          workBtn.type = "button";
          workBtn.className = col.key === "pending" ? "ss-btn ss-btn-primary" : "ss-btn";
          workBtn.textContent = getActionLabel(col.key);
          workBtn.addEventListener("click", () => onWorkTask(item));
          footerEl.appendChild(workBtn);
          card.appendChild(footerEl);

          card.addEventListener("click", (e) => {
            if (e.target.closest(".ss-kanban-card-footer")) return;
            openTaskDialog(item);
          });

          dropZone.appendChild(card);
        }
      }

      colEl.appendChild(dropZone);
      board.appendChild(colEl);
    }

    listWrap.appendChild(board);

    if (filterState.query.trim() && firstMatchCol) {
      requestAnimationFrame(() => {
        const boardRect = board.getBoundingClientRect();
        const colRect = firstMatchCol.getBoundingClientRect();
        const isVisible =
          colRect.left >= boardRect.left - 4 && colRect.right <= boardRect.right + 4;
        if (!isVisible) {
          board.scrollTo({
            left: firstMatchCol.offsetLeft - board.offsetLeft,
            behavior: "smooth",
          });
        }
      });
    }
  }

  function renderContent() {
    listWrap.innerHTML = "";
    if (filterState.view === "kanban") {
      renderKanbanView();
    } else {
      renderListView();
    }
  }

  searchInput.addEventListener("input", (e) => {
    filterState.query = e.target.value;
    renderContent();
  });

  syncViewButtons();
  renderContent();
  return shell;
}
