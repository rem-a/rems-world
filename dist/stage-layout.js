
(() => {
  const sky = document.querySelector(".sky");
  const map = document.querySelector(".map");
  const player = document.querySelector(".music-player");
  const dock = document.querySelector(".add-dock");
  const desktop = matchMedia("(min-width: 851px)");
  let clearance = 0;
  let musicFloor = 0;
  let queued = false;
  const overlaps = (a, b, gap) => a.right + gap > b.left && a.left - gap < b.right;

  function update() {
    queued = false;
    let required = 0;
    let floor = 0;
    if (desktop.matches) {
      const panel = player.getBoundingClientRect();
      const add = dock.getBoundingClientRect();
      if (add.width && add.height && overlaps(panel, add, 14)) {
        floor = Math.max(0, Math.ceil(panel.bottom + musicFloor - add.top + 14));
      }
      const baselineTop = panel.top - clearance + musicFloor - floor;
      const baselineBottom = panel.bottom - clearance + musicFloor - floor;
      for (const item of map.querySelectorAll(".hero, .favorite")) {
        const box = item.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        if (overlaps(box, panel, 36) && box.top - 36 < baselineBottom) {
          required = Math.max(required, Math.ceil(box.bottom + 36 - baselineTop));
        }
        if (add.width && overlaps(box, add, 24) && box.top - 24 < add.bottom - clearance) {
          required = Math.max(required, Math.ceil(box.bottom + 24 - add.top + clearance));
        }
      }
    }
    if (floor !== musicFloor) {
      musicFloor = floor;
      sky.style.setProperty("--music-floor", floor + "px");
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
  observer.observe(dock);
  desktop.addEventListener("change", schedule);
  window.addEventListener("resize", schedule);
  window.addEventListener("world-player-layout", schedule);
  schedule();
})();
