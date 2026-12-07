
(() => {
  const root = document.documentElement;
  const world = document.querySelector(".sky");
  const cover = document.querySelector(".world-loader");
  const status = cover.querySelector(".loader-status");
  const retry = cover.querySelector(".loader-retry");
  const visibleSince = performance.now();
  const minimumVisibleTime = 625;
  let finished = false;
  let checking = false;
  world.inert = true;
  world.setAttribute("aria-busy", "true");
  retry.addEventListener("click", () => location.reload());

  function finish(error) {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    observer.disconnect();
    if (error) {
      cover.dataset.error = "";
      status.textContent = error;
      retry.hidden = false;
      return;
    }
    function reveal() {
      cover.hidden = true;
      world.inert = false;
      world.removeAttribute("aria-busy");
    }
    cover.dataset.loaded = "";
    status.textContent = "Ready";
    const fallback = setTimeout(reveal, 650);
    cover.addEventListener("animationend", event => {
      if (event.target !== cover || event.animationName !== "loader-reveal") return;
      clearTimeout(fallback);
      reveal();
    });
  }

  async function check() {
    if (finished || checking || document.readyState === "loading") return;
    const {bubblesBoot, preferencesBoot} = root.dataset;
    if (bubblesBoot === "failed" || preferencesBoot === "failed") {
      finish("Your world couldn’t finish loading. Check your connection and try again.");
      return;
    }
    if (bubblesBoot !== "ready" || preferencesBoot !== "ready") return;
    checking = true;
    try {
      const images = Array.from(world.querySelectorAll('img[src^="data:image/"]:not([hidden])'));
      await Promise.all([document.fonts?.ready, ...images.map(image => image.decode())]);
      const remaining = minimumVisibleTime - (performance.now() - visibleSince);
      if (remaining > 0) await new Promise(resolve => setTimeout(resolve, remaining));
      finish();
    } catch {
      finish("A saved image couldn’t load. Try opening your world again.");
    }
  }

  const observer = new MutationObserver(check);
  observer.observe(root, {attributes:true, attributeFilter:["data-bubbles-boot","data-preferences-boot"]});
  const timeout = setTimeout(() => finish("Your world is taking longer than expected to load. Try again."), 18000);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", check, {once:true});
  else check();
})();
