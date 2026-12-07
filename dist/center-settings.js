
(() => {
  const heading = document.querySelector(".hero h1");
  const about = document.querySelector(".about-text");
  const trigger = document.querySelector(".open-settings");
  const dialog = document.querySelector(".settings-dialog");
  const form = dialog.querySelector("form");
  const field = form.elements.namedItem("centerTitle");
  const bio = form.elements.namedItem("aboutText");
  const feedback = form.querySelector(".feedback:not(.backup-feedback)");
  const submit = form.querySelector(".save");
  const defaults = worldPreferences.defaults;
  const darkTheme = form.elements.namedItem("darkTheme");
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  let savedTheme = "light";
  let openedTheme = "light";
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

  worldPreferences.subscribe(values => {
    heading.textContent = values.world_title;
    heading.toggleAttribute("data-custom-title", values.world_title !== defaults.world_title);
    const length = Array.from(values.world_title).length;
    heading.style.setProperty("--title-scale", Math.max(.58, Math.min(1, 15 / length)));
    about.textContent = values.about_me;
    const nextTheme = values.theme === "dark" ? "dark" : "light";
    if (savedTheme !== nextTheme) {
      root.dataset.theme = nextTheme;
      themeColor?.setAttribute("content", nextTheme === "dark" ? "#1f1837" : "#ede3fa");
      queueConnections();
    }
    savedTheme = nextTheme;
    savedPhoto = validPhoto(values.profile_image) ? values.profile_image : null;
    setPicture(stamp, stampImage, savedPhoto);
  });

  trigger.addEventListener("click", () => {
    field.value = heading.textContent;
    bio.value = about.textContent;
    openedTheme = savedTheme;
    darkTheme.checked = openedTheme === "dark";
    photoRevision++;
    photoInput.value = "";
    draftPhoto = savedPhoto;
    photoChanged = false;
    showPreview();
    feedback.textContent = "";
    dialog.querySelector(".backup-feedback").textContent = "";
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
      const theme = darkTheme.checked ? "dark" : "light";
      if (theme !== openedTheme) patch.theme = theme;
      await worldPreferences.save(patch);
      dialog.close();
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });
})();
