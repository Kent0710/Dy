/* StudySprite Client Router & State Store */

import { api } from "./api.js";
import { AgentChat } from "./components/AgentChat.js";
import { AssignmentList } from "./components/AssignmentList.js";
import { NavSidebar } from "./components/NavSidebar.js";
import { SectionHeader } from "./components/SectionHeader.js";
import { SystemStatus } from "./components/SystemStatus.js";
import { WorkspaceViewer } from "./components/WorkspaceViewer.js";

const state = {
  route: "overview",
  status: null,
  courses: [],
  items: [],
  activeWorkspace: null,
  messages: [],
  syncing: false,
  syncNote: "",
  busyAssignmentId: null,
  chatSending: false,
};

const root = document.getElementById("app");

async function refreshData() {
  const [status, triage] = await Promise.all([api.getStatus(), api.getTriage()]);
  state.status = status;
  state.courses = triage.courses || [];
  state.items = triage.items || [];
}

function navigate(route) {
  state.route = route;
  if (route !== "workspace") {
    state.activeWorkspace = null;
  }
  render();
}

async function handleSync() {
  state.syncing = true;
  state.syncNote = "";
  render();
  try {
    const res = await api.syncCanvas();
    state.syncNote = `Synced ${res.synced.courses} courses, ${res.synced.assignments} items`;
    await refreshData();
  } catch (err) {
    state.syncNote = err.message;
  } finally {
    state.syncing = false;
    render();
  }
}

async function handleOpenWorkspace(item) {
  try {
    const ws = await api.getWorkspace(item.course_slug, item.assignment_slug);
    state.activeWorkspace = {
      ...ws,
      title: item.assignment.name,
      courseName: item.assignment.course_name,
    };
    state.route = "workspace";
    render();
  } catch (err) {
    state.syncNote = err.message;
    render();
  }
}

async function handleScaffold(item) {
  state.busyAssignmentId = item.assignment.id;
  render();
  try {
    const res = await api.scaffoldAssignment(item.assignment.id, true);
    await refreshData();
    state.activeWorkspace = {
      course_slug: res.item.course_slug,
      assignment_slug: res.item.assignment_slug,
      brief_md: res.brief_md,
      notes_md: res.notes_md,
      title: res.item.assignment.name,
      courseName: res.item.assignment.course_name,
    };
    state.route = "workspace";
  } catch (err) {
    state.syncNote = err.message;
  } finally {
    state.busyAssignmentId = null;
    render();
  }
}

async function handleChatSend(text) {
  state.messages = [...state.messages, { role: "user", text }];
  state.chatSending = true;
  render();
  try {
    const res = await api.chat(text);
    state.messages = [...state.messages, { role: "assistant", text: res.reply }];
  } catch (err) {
    state.messages = [...state.messages, { role: "assistant", text: `Error: ${err.message}` }];
  } finally {
    state.chatSending = false;
    render();
  }
}

function renderOverview(main) {
  main.appendChild(
    SectionHeader({
      title: "Overview",
      subtitle: "Prioritized Canvas coursework and local workspaces on your Sprite.",
      actionLabel: state.syncing ? "Syncing..." : "Sync Canvas",
      actionDisabled: state.syncing,
      onAction: handleSync,
    })
  );

  const metricsSection = document.createElement("section");
  metricsSection.className = "ss-section section-enter";
  metricsSection.style.setProperty("--stagger", "1");

  const counts = state.status?.counts || { courses: 0, assignments_pending: 0, assignments_total: 0 };
  const scaffoldedCount = state.items.filter((i) => i.has_workspace).length;

  metricsSection.innerHTML = `
    <div class="ss-metrics">
      <div>
        <div class="ss-metric-value">${counts.courses}</div>
        <div class="ss-metric-label">Active Courses</div>
      </div>
      <div>
        <div class="ss-metric-value">${counts.assignments_pending}</div>
        <div class="ss-metric-label">Pending Assignments</div>
      </div>
      <div>
        <div class="ss-metric-value">${scaffoldedCount}</div>
        <div class="ss-metric-label">Scaffolded Workspaces</div>
      </div>
    </div>
  `;
  main.appendChild(metricsSection);

  const listSection = document.createElement("section");
  listSection.className = "ss-section section-enter";
  listSection.style.setProperty("--stagger", "2");

  const label = document.createElement("h2");
  label.className = "ss-section-label";
  label.textContent = "Priority Queue";
  listSection.appendChild(label);

  listSection.appendChild(
    AssignmentList({
      items: state.items.slice(0, 6),
      busyId: state.busyAssignmentId,
      onOpen: handleOpenWorkspace,
      onScaffold: handleScaffold,
    })
  );
  main.appendChild(listSection);
}

function renderAssignments(main) {
  main.appendChild(
    SectionHeader({
      title: "Assignments",
      subtitle: "All unsubmitted assignments ranked by due date, weight, and course score.",
      actionLabel: state.syncing ? "Syncing..." : "Sync Canvas",
      actionDisabled: state.syncing,
      onAction: handleSync,
    })
  );

  const section = document.createElement("section");
  section.className = "ss-section section-enter";
  section.style.setProperty("--stagger", "1");
  section.appendChild(
    AssignmentList({
      items: state.items,
      busyId: state.busyAssignmentId,
      onOpen: handleOpenWorkspace,
      onScaffold: handleScaffold,
    })
  );
  main.appendChild(section);
}

function renderWorkspace(main) {
  const ws = state.activeWorkspace;
  if (!ws) {
    navigate("assignments");
    return;
  }
  main.appendChild(
    SectionHeader({
      title: ws.title,
      subtitle: ws.courseName || "Workspace",
    })
  );
  main.appendChild(
    WorkspaceViewer({
      workspace: ws,
      onBack: () => navigate("assignments"),
      onSaveNotes: async (notesMd) => {
        await api.saveNotes(ws.course_slug, ws.assignment_slug, notesMd);
        state.activeWorkspace.notes_md = notesMd;
      },
    })
  );
}

function renderAssistant(main) {
  main.appendChild(
    SectionHeader({
      title: "Assistant",
      subtitle: "Ask questions across your synced Canvas courses and local FTS5 notes.",
    })
  );
  main.appendChild(
    AgentChat({
      messages: state.messages,
      sending: state.chatSending,
      onSend: handleChatSend,
    })
  );
}

function renderSystem(main) {
  main.appendChild(
    SectionHeader({
      title: "System",
      subtitle: "Sprites Connector routing and zero-secret environment verification.",
    })
  );
  main.appendChild(SystemStatus({ status: state.status }));
}

function render() {
  root.innerHTML = "";
  root.appendChild(
    NavSidebar({
      activeRoute: state.route,
      syncing: state.syncing,
      syncNote: state.syncNote,
      onNavigate: navigate,
      onSync: handleSync,
    })
  );

  const main = document.createElement("main");
  main.className = "ss-main page-enter";

  if (state.route === "overview") renderOverview(main);
  else if (state.route === "assignments") renderAssignments(main);
  else if (state.route === "workspace") renderWorkspace(main);
  else if (state.route === "assistant") renderAssistant(main);
  else if (state.route === "system") renderSystem(main);

  root.appendChild(main);
}

async function init() {
  render();
  try {
    await refreshData();
  } catch (err) {
    state.syncNote = err.message;
  }
  render();
}

init();
