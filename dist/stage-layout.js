
(() => {
  const sky = document.querySelector(".sky");
  const map = document.querySelector(".map");
  const player = document.querySelector(".music-player");
  const desktop = matchMedia("(min-width: 851px)");
  let clearance = 0;
  let queued = false;

  function update() {
    queued = false;
    let required = 0;
    if (desktop.matches) {
      const panel = player.getBoundingClientRect();
      const baselineTop = panel.top - clearance;
      const baselineBottom = panel.bottom - clearance;
      const gap = 36;
      for (const item of map.querySelectorAll(".hero, .favorite, .hub-actions")) {
        const box = item.getBoundingClientRect();
        if (!box.width || !box.height || box.right + gap <= panel.left ||
            box.left - gap >= panel.right || box.top - gap >= baselineBottom) continue;
        required = Math.max(required, Math.ceil(box.bottom + gap - baselineTop));
      }
    }
    if (required !== clearance) {
      clearance = required;
      sky.style.setProperty("--player-clearance", clearance + "px");
    }
  }

  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  }

  const observer = new ResizeObserver(schedule);
  observer.observe(map);
  observer.observe(player);
  desktop.addEventListener("change", schedule);
  window.addEventListener("resize", schedule);
  window.addEventListener("world-player-layout", schedule);
  schedule();
})();
