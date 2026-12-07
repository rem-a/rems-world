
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
    closeVideo.focus({preventScroll:true});
  }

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
    let url;
    try {
      url = new URL(field.value.trim());
      if (url.protocol !== "https:" || url.username || url.password) throw new Error("Invalid media URL");
    } catch {
      status.textContent = "Enter a YouTube or direct audio link beginning with https://.";
      field.focus();
      return;
    }

    if (youtubeHosts.has(url.hostname)) {
      const id = youtubeId(url);
      if (!id || !videoIdPattern.test(id)) {
        status.textContent = "Paste a link to a single YouTube video.";
        return;
      }
      selection++;
      showVideo(id);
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
