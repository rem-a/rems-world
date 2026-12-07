
(() => {
  const heading = document.querySelector(".hero h1");
  const about = document.querySelector(".about-text");
  const trigger = document.querySelector(".open-settings");
  const dialog = document.querySelector(".settings-dialog");
  const form = dialog.querySelector("form");
  const field = form.elements.namedItem("centerTitle");
  const bio = form.elements.namedItem("aboutText");
  const feedback = form.querySelector(".settings-feedback");
  const submit = form.querySelector(".save");
  const defaults = worldPreferences.defaults;
  const themeToggle = document.querySelector(".theme-toggle");
  const aestheticOptions = form.querySelector(".aesthetic-options");
  const aestheticLabel = aestheticOptions.querySelector(".aesthetic-current");
  const aestheticChoices = Array.from(form.querySelectorAll('[name="aesthetic"]'));
  const aesthetics = new Map(aestheticChoices.map(choice => [choice.value, choice.closest("label").lastElementChild.textContent]));
  let savedAesthetic = "bubbles";
  let openedAesthetic = "bubbles";
  const profilePickerLabel = form.querySelector(".profile-picker-label");
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  let savedTheme = "light";
  let themeReady = false;
  let themePending = false;
  const stamp = document.querySelector(".profile-stamp");
  const stampImage = stamp.querySelector("img");
  const photoInput = form.elements.namedItem("profilePhoto");
  const preview = form.querySelector(".profile-preview");
  const removePhoto = form.querySelector(".profile-remove");
  let savedPhoto = null;
  let draftPhoto = null;
  let photoChanged = false;
  let photoRevision = 0;

  function setPicture(container, image, photo) {
    container.hidden = !photo;
    if (!photo) image.removeAttribute("src");
    else if (image.getAttribute("src") !== photo) image.src = photo;
  }

  function showPreview() {
    setPicture(preview, preview, draftPhoto);
    removePhoto.hidden = !draftPhoto;
    profilePickerLabel.textContent = draftPhoto ? "Replace photo" : "Choose photo";
  }

  photoInput.addEventListener("change", async () => {
    const file = photoInput.files[0];
    if (!file) return;
    const revision = ++photoRevision;
    submit.disabled = true;
    feedback.textContent = "Preparing photo…";
    try {
      const prepared = await preparePhoto(file);
      if (photoRevision !== revision) return;
      draftPhoto = prepared;
      photoChanged = true;
      showPreview();
      feedback.textContent = "";
    } catch {
      if (photoRevision === revision) feedback.textContent = "Couldn’t open that photo. Try a JPG, PNG, or WebP under 20 MB.";
    } finally {
      if (photoRevision === revision) {
        photoInput.value = "";
        submit.disabled = false;
      }
    }
  });

  removePhoto.addEventListener("click", () => {
    if (submit.disabled) return;
    draftPhoto = null;
    photoChanged = true;
    photoInput.value = "";
    showPreview();
    photoInput.focus();
  });


  function updateThemeColor() {
    const base = getComputedStyle(root).getPropertyValue("--base").trim();
    themeColor?.setAttribute("content", base || (root.dataset.theme === "dark" ? "#1f1837" : "#ede3fa"));
  }

  function showAesthetic(value) {
    const aesthetic = aesthetics.has(value) ? value : "bubbles";
    aestheticLabel.textContent = aesthetics.get(aesthetic);
    if (root.dataset.aesthetic === aesthetic) return;
    root.dataset.aesthetic = aesthetic;
    updateThemeColor();
    queueConnections();
  }

  aestheticOptions.addEventListener("change", event => {
    if (event.target.name === "aesthetic") showAesthetic(event.target.value);
  });

  dialog.addEventListener("close", () => showAesthetic(savedAesthetic));

  function showTheme(theme) {
    if (root.dataset.theme !== theme) {
      root.dataset.theme = theme;
      updateThemeColor();
      queueConnections();
    }
    themeToggle.setAttribute("aria-pressed", String(theme === "dark"));
    themeToggle.title = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  }

  themeToggle.addEventListener("click", async () => {
    if (!themeReady || themePending) return;
    const next = savedTheme === "dark" ? "light" : "dark";
    themePending = themeToggle.disabled = true;
    showTheme(next);
    try {
      await worldPreferences.save({theme:next});
    } catch (error) {
      cloudStatus.textContent = error.message;
    } finally {
      themePending = themeToggle.disabled = false;
      showTheme(savedTheme);
    }
  });

  worldPreferences.subscribe((values, state) => {
    heading.textContent = values.world_title;
    heading.toggleAttribute("data-custom-title", values.world_title !== defaults.world_title);
    const length = Array.from(values.world_title).length;
    heading.style.setProperty("--title-scale", Math.max(.58, Math.min(1, 15 / length)));
    about.textContent = values.about_me;
    savedAesthetic = aesthetics.has(values.aesthetic) ? values.aesthetic : "bubbles";
    if (!dialog.open || state !== "ready") showAesthetic(savedAesthetic);
    savedTheme = values.theme === "dark" ? "dark" : "light";
    themeReady = state === "ready";
    themeToggle.hidden = !themeReady;
    if (!themePending || !themeReady) showTheme(savedTheme);
    savedPhoto = validPhoto(values.profile_image) ? values.profile_image : null;
    setPicture(stamp, stampImage, savedPhoto);
  });

  trigger.addEventListener("click", () => {
    field.value = heading.textContent;
    bio.value = about.textContent;
    photoRevision++;
    photoInput.value = "";
    draftPhoto = savedPhoto;
    photoChanged = false;
    showPreview();
    feedback.textContent = "";
    dialog.querySelector(".backup-feedback").textContent = "";
    dialog.querySelector(".backup-options").open = false;
    aestheticOptions.open = false;
    openedAesthetic = savedAesthetic;
    form.elements.namedItem("aesthetic").value = openedAesthetic;
    showAesthetic(openedAesthetic);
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
      const patch = {world_title:title, about_me:aboutValue};
      if (photoChanged) patch.profile_image = draftPhoto;
      const aesthetic = form.elements.namedItem("aesthetic").value;
      if (aesthetics.has(aesthetic) && aesthetic !== openedAesthetic) patch.aesthetic = aesthetic;
      await worldPreferences.save(patch);
      dialog.close();
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });
})();
