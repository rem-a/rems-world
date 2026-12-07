
(() => {
  const player = document.querySelector(".music-player");
  const form = player.querySelector("form");
  const field = form.elements.namedItem("url");
  const audio = player.querySelector("audio");
  const video = player.querySelector(".music-video");
  const frame = video.querySelector(".music-video-frame");
  const watchLink = video.querySelector("a");
  const closeVideo = video.querySelector(".close-video");
  const status = player.querySelector("[role=status]");
  const videoIdPattern = /^[A-Za-z0-9_-]{11}$/;
  const youtubeHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com",
    "youtube-nocookie.com", "www.youtube-nocookie.com", "youtu.be", "www.youtu.be"]);
  let selection = 0;
  let savedLink = null;
  let saving = false;
  const clearLink = player.querySelector(".clear-media-link");
  const loadLink = form.querySelector("button[type=submit]");

  function youtubeId(url) {
    const path = url.pathname.split("/");
    if (url.hostname === "youtu.be" || url.hostname === "www.youtu.be") return path[1];
    if (url.pathname === "/watch") return url.searchParams.get("v");
    if (["shorts", "live", "embed"].includes(path[1])) return path[2];
    return null;
  }

  function removeVideo() {
    frame.replaceChildren();
    watchLink.removeAttribute("href");
    video.hidden = true;
    audio.hidden = false;
    player.removeAttribute("data-video");
  }

  function showVideo(id) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    audio.hidden = true;
    const iframe = document.createElement("iframe");
    iframe.title = "YouTube video player";
    iframe.src = "https://www.youtube-nocookie.com/embed/" + id;
    iframe.allow = "encrypted-media; picture-in-picture; fullscreen";
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    frame.replaceChildren(iframe);
    watchLink.href = "https://www.youtube.com/watch?v=" + id;
    video.hidden = false;
    player.setAttribute("data-video", "");
    status.textContent = "";

  }

  function showSavedLink(link) {
    field.value = link ?? "";
    if (!link) {
      removeVideo();
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      return;
    }
    let url;
    try {
      url = new URL(link);
      if (url.protocol !== "https:" || url.username || url.password) throw new Error("Invalid media URL");
    } catch {
      removeVideo();
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      status.textContent = "The saved link is invalid. Paste another link or clear it.";
      return;
    }
    const id = youtubeHosts.has(url.hostname) ? youtubeId(url) : null;
    if (id && videoIdPattern.test(id)) showVideo(id);
    else {
      removeVideo();
      audio.src = url.href;
      audio.load();
    }
  }

  worldPreferences.subscribe((values, state) => {
    const link = state === "ready" ? values.media_url : null;
    if (link === savedLink) return;
    savedLink = link;
    clearLink.hidden = !link;
    showSavedLink(link);
  });

  function setSaving(value) {
    saving = loadLink.disabled = clearLink.disabled = value;
  }

  clearLink.addEventListener("click", async () => {
    if (saving) return;
    setSaving(true);
    try {
      await worldPreferences.save({media_url:null});
      status.textContent = "Saved link cleared.";
      field.focus();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      setSaving(false);
    }
  });

  closeVideo.addEventListener("click", () => {
    selection++;
    removeVideo();
    status.textContent = "";
    field.focus();
  });

  audio.addEventListener("playing", () => {
    if (!audio.hidden) status.textContent = "";
  });
  audio.addEventListener("error", () => {
    if (!audio.hidden && audio.getAttribute("src")) {
      status.textContent = "Couldn’t play this link. Try a direct HTTPS audio file or stream.";
    }
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (saving) return;
    let url;
    try {
      url = new URL(field.value.trim());
      if (url.protocol !== "https:" || url.username || url.password || url.href.length > 2048) throw new Error("Invalid media URL");
    } catch {
      status.textContent = "Enter a YouTube or direct audio link beginning with https://.";
      field.focus();
      return;
    }

    const isYouTube = youtubeHosts.has(url.hostname);
    const id = isYouTube ? youtubeId(url) : null;
    if (isYouTube && (!id || !videoIdPattern.test(id))) {
      status.textContent = "Paste a link to a single YouTube video.";
      return;
    }

    const link = isYouTube ? "https://www.youtube.com/watch?v=" + id : url.href;
    setSaving(true);
    status.textContent = "Saving link…";
    try {
      await worldPreferences.save({media_url:link});
    } catch (error) {
      status.textContent = error.message;
      return;
    } finally {
      setSaving(false);
    }

    if (isYouTube) {
      selection++;
      if (video.hidden) showVideo(id);
      status.textContent = "";
      closeVideo.focus({preventScroll:true});
      return;
    }

    const current = ++selection;
    removeVideo();
    status.textContent = "Opening audio…";
    if (audio.getAttribute("src") !== url.href || audio.error) {
      audio.src = url.href;
      audio.load();
    }
    try {
      await audio.play();
      if (current === selection) status.textContent = "";
    } catch (error) {
      if (selection !== current) return;
      status.textContent = error.name === "NotAllowedError"
        ? "Use the play button below to start the audio."
        : "Couldn’t play this link. Try a direct HTTPS audio file or stream.";
    }
  });
})();
