// Animation loop with a capped variable timestep and explicit GPU-idle pause support.

export function createLoop({ update, render, maxDt = 1 / 20 }) {
  let raf = 0;
  let running = false;
  let last = 0;
  let time = 0;
  let frame = 0;

  function tick(now) {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const raw = last ? now - last : 1000 / 60;
    last = now;
    const dt = Math.min(raw / 1000, maxDt);
    time += dt;
    frame++;
    update(dt);
    render(dt);
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    renderOnce() {
      update(0);
      render(0);
    },
    get running() { return running; },
    get time() { return time; },
    get frame() { return frame; },
  };
}
