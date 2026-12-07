
(() => {
  const card = document.querySelector(".links-card");
  const list = card.querySelector(".links-list");
  const empty = card.querySelector(".links-empty");
  const edit = card.querySelector(".links-edit");
  const dialog = document.querySelector(".links-dialog");
  const form = dialog.querySelector("form");
  const rows = dialog.querySelector(".links-draft");
  const add = dialog.querySelector(".link-add");
  const cancel = dialog.querySelector(".links-cancel");
  const save = dialog.querySelector(".save");
  const feedback = dialog.querySelector(".feedback");
  const limit = 12;
  let links = [];
  let ready = false;

  function safeUrl(input) {
    if (typeof input !== "string") return null;
    const trimmed = input.trim();
    if (!trimmed || trimmed.length > 2048 || /\s/.test(trimmed)) return null;
    try {
      const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : "https://" + trimmed);
      if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password ||
          url.href.length > 2048) return null;
      return url;
    } catch {
      return null;
    }
  }

  function render() {
    list.replaceChildren();
    for (const link of links) {
      const item = document.createElement("li");
      const anchor = document.createElement("a");
      anchor.href = link.url;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.textContent = link.label;
      item.append(anchor);
      list.append(item);
    }
    empty.hidden = !ready || !!links.length;
    list.hidden = edit.hidden = !ready || !links.length;
    card.hidden = !ready;
  }

  worldPreferences.subscribe((values, state) => {
    ready = state === "ready";
    links = ready && Array.isArray(values.links) ? values.links.slice(0, limit).flatMap(link => {
      const url = safeUrl(link?.url);
      const label = typeof link?.label === "string" ? link.label.trim().slice(0,60) : "";
      return url && label ? [{url:url.href, label}] : [];
    }) : [];
    if (!ready && dialog.open) dialog.close();
    render();
  });

  function updateAdd() {
    add.disabled = rows.children.length >= limit;
  }

  function addRow(link = {}) {
    const row = document.createElement("div");
    row.className = "link-row";
    const nameLabel = document.createElement("label");
    nameLabel.className = "link-name-field";
    nameLabel.textContent = "Name";
    const name = document.createElement("input");
    name.className = "link-name";
    name.maxLength = 60;
    name.value = link.label ?? "";
    nameLabel.append(name);

    const urlLabel = document.createElement("label");
    urlLabel.textContent = "Link";
    const address = document.createElement("input");
    address.className = "link-address";
    address.inputMode = "url";
    address.maxLength = 2048;
    address.autocomplete = "url";
    address.placeholder = "example.com";
    address.value = link.url ?? "";
    urlLabel.append(address);

    const remove = document.createElement("button");
    remove.className = "cancel link-remove";
    remove.type = "button";
    remove.setAttribute("aria-label", "Remove link");
    remove.title = "Remove link";
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      const neighbor = row.nextElementSibling ?? row.previousElementSibling;
      row.remove();
      updateAdd();
      (neighbor?.querySelector(".link-name") ?? add).focus();
    });

    row.append(nameLabel, urlLabel, remove);
    rows.append(row);
    updateAdd();
    return name;
  }

  function openLinks() {
    if (!ready) return;
    rows.replaceChildren();
    feedback.textContent = "";
    if (links.length) links.forEach(addRow);
    else addRow();
    dialog.showModal();
    rows.querySelector("input")?.focus();
  }

  empty.addEventListener("click", openLinks);
  edit.addEventListener("click", openLinks);
  add.addEventListener("click", () => {
    if (rows.children.length < limit) addRow().focus();
  });
  cancel.addEventListener("click", () => {
    if (!save.disabled) dialog.close();
  });
  dialog.addEventListener("cancel", event => {
    if (save.disabled) event.preventDefault();
  });
  dialog.addEventListener("close", () => {
    rows.replaceChildren();
    if (ready) (links.length ? edit : empty).focus({preventScroll:true});
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!ready || save.disabled) return;
    const next = [];
    for (const row of rows.children) {
      const name = row.querySelector(".link-name");
      const address = row.querySelector(".link-address");
      const label = name.value.trim();
      if (!label && !address.value.trim()) continue;
      const url = safeUrl(address.value);
      if (!label || !url) {
        feedback.textContent = "Give each link a name and a valid web address.";
        (label ? address : name).focus();
        return;
      }
      next.push({label,url:url.href});
    }

    save.disabled = true;
    feedback.textContent = "Saving links…";
    try {
      await worldPreferences.save({links:next});
      dialog.close();
      cloudStatus.textContent = "Links saved.";
    } catch (error) {
      if (dialog.open) feedback.textContent = error.message;
    } finally {
      save.disabled = false;
    }
  });
})();
