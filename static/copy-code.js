// Adds a copy button to every <pre>. Without JS or the Clipboard API
// (plain http) the blocks stay as they are.
(() => {
  if (!navigator.clipboard) return;

  const LABEL = "Скопировать код";
  const RESULTS = {
    done: "Скопировано",
    error: "Не удалось скопировать, код выделен",
  };
  const ICONS = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <g class="icon-copy"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4V4h11v1"/></g>
      <path class="icon-done" d="M5 12.5l4.5 4.5L19 7.5"/>
      <path class="icon-error" d="M6 6l12 12M18 6L6 18"/>
    </svg>`;

  const status = document.createElement("div");
  status.className = "copy-status";
  status.setAttribute("role", "status");
  document.body.append(status);

  for (const pre of document.querySelectorAll("pre")) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "copy-button";
    button.title = LABEL;
    button.setAttribute("aria-label", LABEL);
    button.innerHTML = ICONS;

    let timer;
    button.addEventListener("click", async () => {
      let result = "done";
      try {
        // No trailing newline: pasting must not run the last command.
        await navigator.clipboard.writeText(pre.textContent.replace(/\n+$/, ""));
      } catch {
        result = "error";
        getSelection().selectAllChildren(pre);
      }
      button.dataset.state = result;
      status.textContent = RESULTS[result];
      clearTimeout(timer);
      timer = setTimeout(() => {
        delete button.dataset.state;
        status.textContent = "";
      }, 2000);
    });

    const block = document.createElement("div");
    block.className = "code-block";
    pre.replaceWith(block);
    block.append(pre, button);
  }
})();
