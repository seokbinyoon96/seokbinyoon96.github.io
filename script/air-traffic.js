// An illustrative encounter. The projected tracks meet halfway across the field.
// Both aircraft ease to their right on approach and resume their original course.
(() => {
  const silhouette = new Path2D('M9 0 Q8 -1.1 5 -1.1 L2 -1.2 L-2.8 -6.7 L-4.1 -6.7 L-2.2 -1.1 L-6 -.8 L-7.7 -2.8 L-8.5 -2.8 L-7.9 0 L-8.5 2.8 L-7.7 2.8 L-6 .8 L-2.2 1.1 L-4.1 6.7 L-2.8 6.7 L2 1.2 L5 1.1 Q8 1.1 9 0Z');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  for (const canvas of document.querySelectorAll('.air-traffic')) {
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    const pair = canvas.classList.contains('air-traffic-pair');
    let time = pair ? 0.34 : 0.62;
    let width = 0, height = 0, frame = 0, lastPaint = 0;
    let visible = false;

    function position(t, reverse) {
      const x = width * (1.2 * t - 0.1);
      const course = height * (0.66 - 0.32 * t);
      const turn = pair ? Math.min(36, height * 0.17) * Math.exp(-((t - 0.5) ** 2) / 0.027) : 0;
      return reverse ? [width - x, height - course - turn] : [x, course + turn];
    }

    function aircraft(t, reverse) {
      const [x, y] = position(t, reverse);
      const [aheadX, aheadY] = position(t + 0.001, reverse);
      const tail = position(t - 0.24, reverse);
      const gradient = ctx.createLinearGradient(...tail, x, y);
      gradient.addColorStop(0, 'transparent');
      gradient.addColorStop(1, ctx.fillStyle);
      ctx.strokeStyle = gradient;
      ctx.globalAlpha = 0.73;
      ctx.beginPath();
      ctx.moveTo(...tail);
      for (let i = 1; i <= 16; i++) ctx.lineTo(...position(t - 0.24 * (1 - i / 16), reverse));
      ctx.stroke();
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(aheadY - y, aheadX - x));
      const scale = width < 120 ? 0.68 : 0.9;
      ctx.scale(scale, scale);
      ctx.fill(silhouette);
      ctx.restore();
    }

    function paint() {
      ctx.clearRect(0, 0, width, height);
      aircraft(time, false);
      if (pair) aircraft(time, true);
    }

    function tick(now) {
      // Cap decorative updates to 24 fps and freeze time while offscreen.
      if (!lastPaint || now - lastPaint >= 1000 / 24) {
        if (lastPaint) time = (time + Math.min(now - lastPaint, 150) / 46000) % 1;
        paint();
        lastPaint = now;
      }
      frame = requestAnimationFrame(tick);
    }

    function refresh() {
      cancelAnimationFrame(frame);
      lastPaint = 0;
      if (!visible || document.hidden || reducedMotion.matches) return;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = getComputedStyle(canvas).color;
      frame = requestAnimationFrame(tick);
    }

    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh(); }).observe(canvas);
    new ResizeObserver(refresh).observe(canvas);
    new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    document.addEventListener('visibilitychange', refresh);
    reducedMotion.addEventListener('change', refresh);
  }
})();
