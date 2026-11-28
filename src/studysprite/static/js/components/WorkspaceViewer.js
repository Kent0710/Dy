/* Reusable workspace viewer for BRIEF.md and persistent NOTES.md editor */

import { renderMarkdown } from "../markdown.js";

export function WorkspaceViewer({ workspace, onBack, onSaveNotes }) {
  const wrap = document.createElement("div");

  let activeTab = "brief";
  let currentNotes = workspace.notes_md || "";
  let saveStatus = "";

  const tabs = document.createElement("div");
  tabs.className = "ss-tabs section-enter";
  tabs.style.setProperty("--stagger", "1");

  const briefTab = document.createElement("button");
  briefTab.type = "button";
  briefTab.className = "ss-tab";
  briefTab.textContent = "Brief and Study Plan";

  const notesTab = document.createElement("button");
  notesTab.type = "button";
  notesTab.className = "ss-tab";
  notesTab.textContent = "Working Notes";

  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "ss-btn ss-btn-ghost";
  backBtn.style.marginLeft = "auto";
  backBtn.textContent = "Back to Assignments";
  backBtn.addEventListener("click", onBack);

  tabs.appendChild(briefTab);
  tabs.appendChild(notesTab);
  tabs.appendChild(backBtn);
  wrap.appendChild(tabs);

  const panel = document.createElement("div");
  panel.className = "section-enter";
  panel.style.setProperty("--stagger", "2");
  wrap.appendChild(panel);

  function renderPanel() {
    briefTab.setAttribute("aria-selected", String(activeTab === "brief"));
    notesTab.setAttribute("aria-selected", String(activeTab === "notes"));
    panel.innerHTML = "";

    if (activeTab === "brief") {
      const prose = document.createElement("article");
      prose.className = "ss-prose page-enter";
      prose.innerHTML = renderMarkdown(workspace.brief_md);
      panel.appendChild(prose);
      return;
    }

    const editorWrap = document.createElement("div");
    editorWrap.className = "ss-chat-composer page-enter";

    const textarea = document.createElement("textarea");
    textarea.className = "ss-textarea ss-textarea-notes";
    textarea.value = currentNotes;
    textarea.addEventListener("input", (e) => {
      currentNotes = e.target.value;
    });
    editorWrap.appendChild(textarea);

    const bar = document.createElement("div");
    bar.className = "ss-chat-bar";

    const statusEl = document.createElement("div");
    statusEl.className = "ss-status-line";
    statusEl.textContent = saveStatus;

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "ss-btn ss-btn-primary";
    saveBtn.textContent = "Save Notes";
    saveBtn.addEventListener("click", async () => {
      saveBtn.disabled = true;
      statusEl.textContent = "Saving to persistent disk...";
      try {
        await onSaveNotes(currentNotes);
        saveStatus = "Saved to NOTES.md";
        statusEl.textContent = saveStatus;
      } catch (err) {
        statusEl.textContent = err.message;
      } finally {
        saveBtn.disabled = false;
      }
    });

    bar.appendChild(statusEl);
    bar.appendChild(saveBtn);
    editorWrap.appendChild(bar);
    panel.appendChild(editorWrap);
  }

  briefTab.addEventListener("click", () => {
    activeTab = "brief";
    renderPanel();
  });
  notesTab.addEventListener("click", () => {
    activeTab = "notes";
    renderPanel();
  });

  renderPanel();
  return wrap;
}
