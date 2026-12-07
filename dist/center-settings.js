
(() => {
  const heading = document.querySelector(".hero h1");
  const about = document.querySelector(".about-text");
  const trigger = document.querySelector(".open-settings");
  const dialog = document.querySelector(".settings-dialog");
  const form = dialog.querySelector("form");
  const field = form.elements.namedItem("centerTitle");
  const bio = form.elements.namedItem("aboutText");
  const feedback = form.querySelector(".feedback");
  const submit = form.querySelector(".save");
  const defaults = worldPreferences.defaults;

  worldPreferences.subscribe(values => {
    heading.textContent = values.world_title;
    heading.toggleAttribute("data-custom-title", values.world_title !== defaults.world_title);
    const length = Array.from(values.world_title).length;
    heading.style.setProperty("--title-scale", Math.max(.58, Math.min(1, 15 / length)));
    about.textContent = values.about_me;
  });

  trigger.addEventListener("click", () => {
    field.value = heading.textContent;
    bio.value = about.textContent;
    feedback.textContent = "";
    dialog.showModal();
    field.select();
  });

  form.querySelector(".close-settings").addEventListener("click", () => {
    if (!submit.disabled) dialog.close();
  });
  dialog.addEventListener("cancel", event => {
    if (submit.disabled) event.preventDefault();
  });
  form.querySelector(".reset-title").addEventListener("click", () => {
    field.value = defaults.world_title;
    feedback.textContent = "";
    field.focus();
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const title = field.value.trim();
    const aboutValue = bio.value.trim() || defaults.about_me;
    if (!title || title.length > 40 || aboutValue.length > 180) {
      feedback.textContent = "Use up to 40 characters for the title and 180 for About me.";
      return;
    }
    submit.disabled = true;
    feedback.textContent = "Saving…";
    try {
      await worldPreferences.save({world_title:title, about_me:aboutValue});
      dialog.close();
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });
})();
