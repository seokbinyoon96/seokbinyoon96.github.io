(() => {
  const silhouette = new Path2D('M9 0 Q8 -1.1 5 -1.1 L2 -1.2 L-2.8 -6.7 L-4.1 -6.7 L-2.2 -1.1 L-6 -.8 L-7.7 -2.8 L-8.5 -2.8 L-7.9 0 L-8.5 2.8 L-7.7 2.8 L-6 .8 L-2.2 1.1 L-4.1 6.7 L-2.8 6.7 L2 1.2 L5 1.1 Q8 1.1 9 0Z');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  for (const canvas of document.querySelectorAll('.air-traffic')) {
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    const forecast = canvas.classList.contains('air-traffic-forecast');
    let time = forecast ? 0.35 : 0.37;
    let width = 0, height = 0, frame = 0, lastPaint = 0;
    let visible = false;

    // Fly along the long axis so the same scene fits a margin or a header.
    function point(along, across) {
      return width >= height ? [along * width, across * height] : [across * width, along * height];
    }

    function trace(path, start, end, opacity, dashed = false) {
      ctx.globalAlpha = opacity;
      ctx.setLineDash(dashed ? [3, 4] : []);
      ctx.lineWidth = dashed ? 1.1 : 1.4;
      ctx.beginPath();
      ctx.moveTo(...path(start));
      for (let i = 1; i <= 18; i++) ctx.lineTo(...path(start + (end - start) * i / 18));
      ctx.stroke();
    }

    function aircraft(path, t, size = 1) {
      const [x, y] = path(t);
      const [nextX, nextY] = path(t + 0.001);
      const tail = path(t - 0.29);
      const fade = ctx.createLinearGradient(...tail, x, y);
      fade.addColorStop(0, 'transparent');
      fade.addColorStop(1, ctx.fillStyle);
      ctx.strokeStyle = fade;
      trace(path, t - 0.29, t, 0.83);
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(nextY - y, nextX - x));
      const scale = (Math.min(width, height) < 78 ? 1.03 : 1.22) * size;
      ctx.scale(scale, scale);
      ctx.fill(silhouette);
      ctx.restore();
    }

    function drawForecast() {
      // The three hypotheses begin at the current aircraft position and heading.
      const center = t => 0.35 + 0.095 * Math.sin((t - 0.15) * Math.PI * 2);
      const track = t => point(1.24 * t - 0.12, center(t));
      ctx.strokeStyle = ctx.fillStyle;
      for (const branch of [-1, 0, 1]) {
        const future = u => point(1.24 * time - 0.12 + u * 0.40,
          center(time + u * 0.40 / 1.24) + branch * 0.20 * u * u);
        trace(future, 0, 1, branch ? 0.52 : 0.68, true);
      }
      aircraft(track, time);
      const returnTrack = t => point(1.12 - 1.24 * t, 0.76 - 0.07 * Math.sin(t * Math.PI * 2));
      aircraft(returnTrack, (time + 0.10) % 1, 0.91);
    }

    function drawControl() {
      const lateral = t => 0.67 - 0.34 * t;
      const crossing = t => point(1.12 - 1.24 * t, 1 - lateral(t));
      const guided = t => point(1.24 * t - 0.12,
        lateral(t) + 0.32 * Math.exp(-((t - 0.5) ** 2) / 0.022));
      const a = guided(time), b = crossing(time);
      const proximity = Math.max(0, 1 - Math.abs(2 * time - 1) / 0.44);
      if (proximity > 0) {
        ctx.strokeStyle = ctx.fillStyle;
        trace(u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u],
          0, 1, proximity * 0.48, true);
      }
      aircraft(guided, time);
      aircraft(crossing, time);
      const overflight = t => point(1.24 * t - 0.12, 0.17 + 0.06 * Math.sin(t * Math.PI));
      aircraft(overflight, (time + 0.39) % 1, 0.86);
    }

    function paint() {
      ctx.clearRect(0, 0, width, height);
      if (forecast) drawForecast();
      else drawControl();
    }

    function tick(now) {
      // Cap decorative updates to 24 fps and freeze time while offscreen.
      if (!lastPaint || now - lastPaint >= 1000 / 24) {
        if (lastPaint) time = (time + Math.min(now - lastPaint, 150) / (forecast ? 40000 : 34000)) % 1;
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
