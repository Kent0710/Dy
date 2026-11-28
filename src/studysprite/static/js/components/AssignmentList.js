/* Reusable tabular assignment list (zero badges, zero dots, zero icons) */

function urgencyToneClass(label) {
  if (!label) return "";
  if (label.startsWith("CRITICAL") || label === "OVERDUE") return "ss-urgency-critical";
  if (label.startsWith("HIGH")) return "ss-urgency-high";
  return "";
}

function formatDue(item) {
  if (item.hours_until_due === null || item.hours_until_due === undefined) {
    return "No due date";
  }
  const h = Number(item.hours_until_due);
  if (h < 0) return `${Math.abs(Math.round(h / 24))}d overdue`;
  if (h < 24) return `Due in ${h.toFixed(1)}h`;
  return `Due in ${Math.round(h / 24)}d`;
}

export function AssignmentList({ items, busyId, onOpen, onScaffold }) {
  if (!items || items.length === 0) {
    const empty = document.createElement("div");
    empty.className = "ss-empty";
    empty.textContent = "No pending assignments in local cache. Run Sync Canvas to fetch courses.";
    return empty;
  }

  const list = document.createElement("div");
  list.className = "ss-list";

  for (const item of items) {
    const row = document.createElement("div");
    row.className = "ss-row";

    const main = document.createElement("div");
    const title = document.createElement("p");
    title.className = "ss-row-title";
    title.textContent = item.assignment.name;
    main.appendChild(title);

    const pts =
      item.assignment.points_possible !== null && item.assignment.points_possible !== undefined
        ? `${item.assignment.points_possible} pts`
        : "Unweighted";
    const meta = document.createElement("div");
    meta.className = "ss-row-meta";
    meta.textContent = `${item.assignment.course_name || "Course"}  /  ${formatDue(item)}  /  ${pts}`;
    main.appendChild(meta);
    row.appendChild(main);

    const urgency = document.createElement("div");
    urgency.className = `ss-urgency ${urgencyToneClass(item.urgency_label)}`;
    urgency.textContent = item.urgency_label;
    row.appendChild(urgency);

    const actions = document.createElement("div");
    actions.className = "ss-row-actions";

    if (item.has_workspace) {
      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "ss-btn";
      openBtn.textContent = "Open";
      openBtn.addEventListener("click", () => onOpen(item));
      actions.appendChild(openBtn);
    }

    const scaffoldBtn = document.createElement("button");
    scaffoldBtn.type = "button";
    scaffoldBtn.className = item.has_workspace ? "ss-btn ss-btn-ghost" : "ss-btn";
    const isBusy = busyId === item.assignment.id;
    scaffoldBtn.disabled = isBusy;
    scaffoldBtn.textContent = isBusy
      ? "Generating..."
      : item.has_workspace
        ? "Refresh Plan"
        : "Scaffold";
    scaffoldBtn.addEventListener("click", () => onScaffold(item));
    actions.appendChild(scaffoldBtn);

    row.appendChild(actions);
    list.appendChild(row);
  }

  return list;
}
