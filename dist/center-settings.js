(() => {
  const heading = document.querySelector(".hero h1");
  const trigger = document.querySelector(".open-settings");
  const dialog = document.querySelector(".settings-dialog");
  const form = dialog.querySelector("form");
  const field = form.elements.namedItem("centerTitle");
  const feedback = form.querySelector(".feedback");
  const defaultTitle = heading.textContent;
  const key = "rems-world:center-title:v1";

  function displayTitle(value) {
    heading.textContent = value;
    heading.toggleAttribute("data-custom-title", value !== defaultTitle);
    const length = Array.from(value).length;
    heading.style.setProperty("--title-scale", Math.max(.58, Math.min(1, 15 / length)));
  }

  try {
    const saved = localStorage.getItem(key)?.trim();
    if (saved && saved.length <= 40) displayTitle(saved);
  } catch {
    // The default stays visible when storage is unavailable.
  }

  trigger.addEventListener("click", () => {
    field.value = heading.textContent;
    feedback.textContent = "";
    dialog.showModal();
    field.select();
  });

  form.querySelector(".close-settings").addEventListener("click", () => dialog.close());
  form.querySelector(".reset-title").addEventListener("click", () => {
    field.value = defaultTitle;
    feedback.textContent = "";
    field.focus();
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    const value = field.value.trim();
    if (!value || value.length > 40) {
      feedback.textContent = "Enter a title between 1 and 40 characters.";
      field.focus();
      return;
    }
    try {
      if (value === defaultTitle) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      feedback.textContent = "This browser couldn’t save your title.";
      return;
    }
    displayTitle(value);
    dialog.close();
  });
})();