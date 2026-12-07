
(() => {
  const player = document.querySelector(".music-player");
  const form = player.querySelector("form");
  const field = form.elements.namedItem("url");
  const audio = player.querySelector("audio");
  const video = player.querySelector(".music-video");
  const frame = video.querySelector(".music-video-frame");
  const watchLink = player.querySelector(".watch-video");
  const closeVideo = player.querySelector(".close-video");
  const status = player.querySelector("[role=status]");
  const videoIdPattern = /^[A-Za-z0-9_-]{11}$/;
  const youtubeHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com",
    "youtube-nocookie.com", "www.youtube-nocookie.com", "youtu.be", "www.youtu.be"]);
  let selection = 0;
  let savedLink = null;
  let saving = false;
  const clearLink = player.querySelector(".clear-media-link");
  const loadLink = form.querySelector("button[type=submit]");



  const resizeGrip = player.querySelector(".video-resize");
  const moveGrip = player.querySelector(".video-move");
  const parent = player.parentElement;
  let gesture = null;
  let offset = 0;
  let preferredWidth = null;
  let storedGeometry = {video_offset:0, video_width:null};
  let pendingGeometry = 0;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function contentWidth() {
    const style = getComputedStyle(parent);
    return parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  }

  function travel() {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return Math.max(0, (contentWidth() - player.getBoundingClientRect().width) / 2 - rem);
  }

  function applyOffset() {
    player.style.setProperty("--video-offset", offset * travel() + "px");
    window.dispatchEvent(new Event("world-player-layout"));
  }

  function applyGeometry(values) {
    offset = Number.isFinite(values.video_offset) ? clamp(values.video_offset, -1, 1) : 0;
    preferredWidth = Number.isFinite(values.video_width) ? clamp(values.video_width, 310, 1000) : null;
    if (preferredWidth === null) player.style.removeProperty("--video-player-width");
    else player.style.setProperty("--video-player-width", preferredWidth + "px");
    applyOffset();
  }

  function adjust(kind, value) {
    if (kind === "move") {
      const limit = travel();
      if (limit) offset = Math.round(clamp(value / limit, -1, 1) * 10000) / 10000;
    } else {
      const gutter = 2 * parseFloat(getComputedStyle(document.documentElement).fontSize);
      const maximum = Math.min(1000, Math.max(1, contentWidth() - gutter));
      if (maximum >= 310) {
        preferredWidth = Math.round(clamp(value, 310, maximum));
        player.style.setProperty("--video-player-width", preferredWidth + "px");
      }
    }
    applyOffset();
  }

  async function persistGeometry(kind) {
    const patch = kind === "move" ? {video_offset:offset} : {video_width:preferredWidth};
    const field = kind === "move" ? "video_offset" : "video_width";
    if (!pendingGeometry && patch[field] === storedGeometry[field]) return;
    pendingGeometry++;
    try {
      await worldPreferences.save(patch);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      pendingGeometry--;
      if (!pendingGeometry && !gesture) applyGeometry(storedGeometry);
    }
  }

  function bindGrip(grip, kind) {
    const flag = kind === "move" ? "data-moving" : "data-resizing";
    const start = () => kind === "move" ? offset * travel() : player.getBoundingClientRect().width;
    grip.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0 || gesture) return;
      gesture = {kind, flag, id:event.pointerId, x:event.clientX, initial:start(), changed:false};
      grip.setPointerCapture(event.pointerId);
      player.setAttribute(flag, "");
    });
    grip.addEventListener("pointermove", event => {
      if (gesture?.id !== event.pointerId || gesture.kind !== kind) return;
      const delta = event.clientX - gesture.x;
      if (!gesture.changed && Math.abs(delta) < 2) return;
      gesture.changed = true;
      adjust(kind, gesture.initial + delta * (kind === "move" ? 1 : 2));
    });
    const finish = event => {
      if (gesture?.id !== event.pointerId || gesture.kind !== kind) return;
      const changed = gesture.changed;
      gesture = null;
      player.removeAttribute(flag);
      if (event.type === "pointerup" && changed) persistGeometry(kind);
      else if (changed) applyGeometry(storedGeometry);
    };
    grip.addEventListener("pointerup", finish);
    grip.addEventListener("pointercancel", finish);
    grip.addEventListener("lostpointercapture", finish);
    grip.addEventListener("keydown", event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      adjust(kind, start() + (event.key === "ArrowRight" ? 24 : -24));
      persistGeometry(kind);
    });
  }

  bindGrip(resizeGrip, "resize");
  bindGrip(moveGrip, "move");
  const geometryObserver = new ResizeObserver(applyOffset);
  geometryObserver.observe(parent);
  geometryObserver.observe(player);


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
    video.hidden = watchLink.hidden = closeVideo.hidden = resizeGrip.hidden = moveGrip.hidden = true;
    audio.hidden = false;
    player.removeAttribute("data-video");
    if (gesture) {
      player.removeAttribute(gesture.flag);
      gesture = null;
      applyGeometry(storedGeometry);
    }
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
    video.hidden = watchLink.hidden = closeVideo.hidden = resizeGrip.hidden = moveGrip.hidden = false;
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
    storedGeometry = {video_offset:values.video_offset ?? 0, video_width:values.video_width ?? null};
    if (state !== "ready" || (!gesture && !pendingGeometry)) applyGeometry(storedGeometry);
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
