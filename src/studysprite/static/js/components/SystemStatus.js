/* Reusable System & Zero-Secret Security Status table */

export function SystemStatus({ status }) {
  const list = document.createElement("div");
  list.className = "ss-kv-list section-enter";
  list.style.setProperty("--stagger", "1");

  if (!status) {
    const empty = document.createElement("div");
    empty.className = "ss-empty";
    empty.textContent = "Loading system diagnostics...";
    return empty;
  }

  const rows = [
    {
      key: "Canvas Endpoint",
      val: status.canvas_base_url || "Not configured",
    },
    {
      key: "Canvas Routing",
      val: status.canvas_gateway_mode
        ? "Fly.io Sprites Gateway (secret injected at gateway)"
        : "Direct local development mode",
    },
    {
      key: "Gemini Endpoint",
      val: `${status.gemini_base_url} (${status.gemini_model})`,
    },
    {
      key: "Gemini Routing",
      val: status.gemini_gateway_mode
        ? "Fly.io Sprites Gateway (secret injected at gateway)"
        : "Direct local development mode",
    },
    {
      key: "Raw Secret Env Vars",
      val: status.zero_secrets_clean
        ? "0 found (Clean Sprite environment)"
        : `Local dev vars present: ${status.exposed_secret_vars.join(", ")}`,
      tone: status.zero_secrets_clean ? "ss-tone-ok" : "ss-tone-critical",
    },
    {
      key: "Persistent Workspace",
      val: status.workspace_dir,
    },
  ];

  for (const row of rows) {
    const el = document.createElement("div");
    el.className = "ss-kv-row";

    const k = document.createElement("div");
    k.className = "ss-kv-key";
    k.textContent = row.key;

    const v = document.createElement("div");
    v.className = `ss-kv-val ${row.tone || ""}`;
    v.textContent = row.val;

    el.appendChild(k);
    el.appendChild(v);
    list.appendChild(el);
  }

  return list;
}
