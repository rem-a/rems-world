
(() => {
  const player = document.querySelector(".music-player");
  const form = player.querySelector("form");
  const field = form.elements.namedItem("url");
  const audio = player.querySelector("audio");
  const status = player.querySelector("[role=status]");
  let selection = 0;

  audio.addEventListener("playing", () => {
    status.textContent = "";
  });
  audio.addEventListener("error", () => {
    if (audio.getAttribute("src")) {
      status.textContent = "Couldn’t play this link. Use a direct HTTPS audio file or compatible stream.";
    }
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    let url;
    try {
      url = new URL(field.value.trim());
      if (url.protocol !== "https:" || url.username || url.password) throw new Error("Invalid audio URL");
    } catch {
      status.textContent = "Enter a direct audio link beginning with https://.";
      field.focus();
      return;
    }

    const current = ++selection;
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
        : "Couldn’t play this link. Use a direct HTTPS audio file or compatible stream.";
    }
  });
})();
