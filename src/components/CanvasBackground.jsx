// src/components/CanvasBackground.jsx
import { useEffect, useRef, useState } from 'react';

const DPR_CAP = 2;
const RESIZE_DEBOUNCE_MS = 150;
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

// Tracks the OS "reduce motion" setting, including changes while open.
function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.(REDUCED_MOTION).matches
  );
  useEffect(() => {
    const query = window.matchMedia?.(REDUCED_MOTION);
    if (!query) return undefined;
    const onChange = () => setReduced(query.matches);
    onChange();
    if (query.addEventListener) {
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    }
    query.addListener(onChange); // older Safari
    return () => query.removeListener(onChange);
  }, []);
  return reduced;
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

export default function CanvasBackground({ effect = 'stars', ghostCount = 4, intensity = 0.5 }) {
  const canvasRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let rafId = 0;
    let running = true;
    let width = 0;
    let height = 0;
    let dpr = 1;

    // Effect-specific state
    let particles = [];
    let fogBlobs = [];
    let flash = 0; // 0..1 flash decay
    let nextFlashAt = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const effectiveIntensity = Math.max(0, Math.min(1, intensity));
    const safeGhostCount = Math.max(0, Math.min(12, Math.floor(ghostCount || 0)));

    // ---- sizing ----
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildParticles();
      // With reduced motion there is no loop, so redraw the still frame.
      if (reducedMotion) drawStill();
    }

    // ---- particle factory ----
    function rebuildParticles() {
      particles = [];
      fogBlobs = [];
      const area = width * height;
      const i = effectiveIntensity;

      if (effect === 'stars') {
        const count = Math.min(220, Math.floor(area / 9000) + 40 + Math.floor(i * 120));
        for (let k = 0; k < count; k++) {
          particles.push({
            x: Math.random() * width,
            y: Math.random() * height * 0.92,
            r: rand(0.4, 1.6),
            phase: Math.random() * Math.PI * 2,
            speed: rand(0.6, 2.2),
            base: rand(0.35, 1),
          });
        }
      } else if (effect === 'ghosts') {
        for (let k = 0; k < safeGhostCount; k++) {
          particles.push({
            x: Math.random() * width,
            baseX: 0,
            y: rand(0, height),
            size: rand(22, 46),
            speed: rand(8, 22) + i * 20,
            driftAmp: rand(12, 40),
            driftSpeed: rand(0.4, 1.1),
            phase: Math.random() * Math.PI * 2,
            alpha: rand(0.35, 0.7),
          });
          particles[k].baseX = particles[k].x;
        }
      } else if (effect === 'fog') {
        const count = Math.min(18, 6 + Math.floor(i * 12));
        for (let k = 0; k < count; k++) {
          fogBlobs.push({
            x: Math.random() * width,
            y: rand(height * 0.15, height * 0.9),
            r: rand(120, 320),
            speed: rand(4, 14),
            alpha: rand(0.1, 0.3),
            wobble: Math.random() * Math.PI * 2,
          });
        }
      } else if (effect === 'drizzle') {
        const count = Math.min(140, 50 + Math.floor(i * 100));
        for (let k = 0; k < count; k++) {
          particles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            len: rand(6, 12),
            speed: rand(120, 240),
            alpha: rand(0.15, 0.35),
          });
        }
      } else if (effect === 'rain') {
        const count = Math.min(360, 120 + Math.floor(i * 260));
        const slant = 0.15 + i * 0.5;
        for (let k = 0; k < count; k++) {
          particles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            len: rand(12, 26),
            speed: rand(420, 800) + i * 300,
            slant,
            alpha: rand(0.2, 0.5),
          });
        }
      } else if (effect === 'snow') {
        const count = Math.min(280, 80 + Math.floor(i * 200));
        for (let k = 0; k < count; k++) {
          particles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            r: rand(1.2, 3.4),
            speed: rand(18, 60) + i * 40,
            driftAmp: rand(6, 24),
            driftSpeed: rand(0.3, 1.0),
            phase: Math.random() * Math.PI * 2,
            alpha: rand(0.5, 0.95),
          });
        }
      } else if (effect === 'storm') {
        const count = Math.min(400, 150 + Math.floor(i * 250));
        const slant = 0.25 + i * 0.5;
        for (let k = 0; k < count; k++) {
          particles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            len: rand(14, 30),
            speed: rand(500, 950) + i * 320,
            slant,
            alpha: rand(0.25, 0.55),
          });
        }
        nextFlashAt = lastTime + rand(600, 1600) * (1.4 - i);
      } else if (effect === 'haze') {
        // no particles
      }
    }

    // ---- drawing helpers ----
    function drawStars(dt) {
      // soft moon glow
      const mx = width * 0.82;
      const my = height * 0.16;
      const mr = Math.max(90, Math.min(width, height) * 0.16);
      const g = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
      g.addColorStop(0, 'rgba(210, 225, 255, 0.22)');
      g.addColorStop(0.5, 'rgba(180, 200, 255, 0.08)');
      g.addColorStop(1, 'rgba(180, 200, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      for (let k = 0; k < particles.length; k++) {
        const p = particles[k];
        p.phase += dt * p.speed;
        const tw = 0.55 + 0.45 * Math.sin(p.phase);
        const a = p.base * tw;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function drawGhost(x, y, size, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      const r = size * 0.5;
      ctx.arc(0, -size * 0.25, r, Math.PI, 0);
      ctx.lineTo(r, size * 0.5);
      // wavy bottom
      const waves = 4;
      const segW = (r * 2) / waves;
      for (let s = 0; s < waves; s++) {
        const x0 = r - s * segW;
        const x1 = x0 - segW * 0.5;
        const x2 = x0 - segW;
        const dir = s % 2 === 0 ? 1 : -1;
        ctx.quadraticCurveTo(x1, size * 0.5 + dir * size * 0.18, x2, size * 0.5);
      }
      ctx.closePath();
      ctx.fill();
      // eyes
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = 'rgba(30, 30, 50, 0.55)';
      ctx.beginPath();
      ctx.arc(-r * 0.3, -size * 0.3, size * 0.06, 0, Math.PI * 2);
      ctx.arc(r * 0.3, -size * 0.3, size * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawGhosts(dt) {
      for (let k = 0; k < particles.length; k++) {
        const p = particles[k];
        p.y -= p.speed * dt;
        p.phase += dt * p.driftSpeed * 2;
        p.x = p.baseX + Math.sin(p.phase) * p.driftAmp;
        if (p.y < -p.size * 2) {
          p.y = height + p.size;
          p.baseX = Math.random() * width;
          p.x = p.baseX;
        }
        drawGhost(p.x, p.y, p.size, p.alpha);
      }
    }

    function drawFog(dt) {
      for (let k = 0; k < fogBlobs.length; k++) {
        const b = fogBlobs[k];
        b.x += b.speed * dt;
        b.wobble += dt * 0.5;
        if (b.x - b.r > width) {
          b.x = -b.r;
          b.y = rand(height * 0.15, height * 0.9);
        }
        const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        g.addColorStop(0, `rgba(220, 225, 235, ${b.alpha})`);
        g.addColorStop(0.6, `rgba(200, 210, 225, ${b.alpha * 0.4})`);
        g.addColorStop(1, 'rgba(200, 210, 225, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawDrizzle(dt) {
      ctx.strokeStyle = '#cfe0f0';
      ctx.lineWidth = 1;
      for (let k = 0; k < particles.length; k++) {
        const p = particles[k];
        p.y += p.speed * dt;
        if (p.y > height) {
          p.y = -p.len;
          p.x = Math.random() * width;
        }
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x, p.y + p.len);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function drawRain(dt) {
      ctx.strokeStyle = '#bcd4ec';
      ctx.lineWidth = 1.2;
      for (let k = 0; k < particles.length; k++) {
        const p = particles[k];
        p.y += p.speed * dt;
        p.x += p.speed * p.slant * dt;
        if (p.y > height + p.len) {
          p.y = -p.len;
          p.x = Math.random() * width;
        }
        if (p.x > width + p.len) {
          p.x = -p.len;
        }
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.len * p.slant, p.y - p.len);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function drawSnow(dt) {
      ctx.fillStyle = '#ffffff';
      for (let k = 0; k < particles.length; k++) {
        const p = particles[k];
        p.y += p.speed * dt;
        p.phase += dt * p.driftSpeed;
        const x = p.x + Math.sin(p.phase) * p.driftAmp;
        if (p.y > height + p.r) {
          p.y = -p.r;
          p.x = Math.random() * width;
        }
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function drawStormFlash(now, dt) {
      if (now >= nextFlashAt) {
        flash = 1;
        nextFlashAt = now + rand(700, 2600) * (1.6 - effectiveIntensity);
      }
      if (flash > 0.001) {
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(
          width * 0.5, height * 0.3, 0,
          width * 0.5, height * 0.3, Math.max(width, height)
        );
        g.addColorStop(0, `rgba(230, 255, 255, ${0.55 * flash})`);
        g.addColorStop(0.5, `rgba(180, 240, 255, ${0.28 * flash})`);
        g.addColorStop(1, 'rgba(180, 240, 255, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'source-over';
        // decay to zero over ~150ms
        flash = Math.max(0, flash - dt / 0.15);
      }
    }

    function drawHaze(dt) {
      elapsed += dt;
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 0.4);
      const a = 0.08 + 0.14 * pulse * (0.5 + effectiveIntensity * 0.5);
      const g = ctx.createRadialGradient(
        width * 0.5, height * 0.6, 0,
        width * 0.5, height * 0.6, Math.max(width, height)
      );
      g.addColorStop(0, `rgba(255, 110, 60, ${a})`);
      g.addColorStop(0.6, `rgba(180, 60, 40, ${a * 0.55})`);
      g.addColorStop(1, 'rgba(120, 30, 20, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    }

    // ---- one frame of the current effect ----
    function drawScene(now, dt) {
      ctx.clearRect(0, 0, width, height);

      switch (effect) {
        case 'stars':
          drawStars(dt);
          break;
        case 'ghosts':
          drawGhosts(dt);
          break;
        case 'fog':
          drawFog(dt);
          break;
        case 'drizzle':
          drawDrizzle(dt);
          break;
        case 'rain':
          drawRain(dt);
          break;
        case 'snow':
          drawSnow(dt);
          break;
        case 'storm':
          drawRain(dt);
          // No lightning flashes when the user asked for reduced motion.
          if (!reducedMotion) drawStormFlash(now, dt);
          break;
        case 'haze':
          drawHaze(dt);
          break;
        default:
          break;
      }
    }

    function stop() {
      running = false;
      cancelAnimationFrame(rafId);
    }

    // The background is decoration: if drawing fails, stop the effect once
    // instead of throwing on every frame. The rest of the app keeps working.
    function safeDraw(now, dt) {
      try {
        drawScene(now, dt);
        return true;
      } catch (error) {
        stop();
        if (import.meta.env.DEV) console.error('Canvas effect stopped:', error);
        return false;
      }
    }

    // Reduced motion: a single still frame (dt = 0 moves nothing).
    function drawStill() {
      if (running) safeDraw(performance.now(), 0);
    }

    // ---- main loop ----
    function frame(now) {
      rafId = 0;
      if (!running) return;

      let dt = (now - lastTime) / 1000;
      lastTime = now;
      if (dt > 0.1) dt = 0.1; // clamp for tab-switch spikes
      if (dt < 0) dt = 0;

      // Schedule the next frame only after this one drew without error.
      if (safeDraw(now, dt)) rafId = requestAnimationFrame(frame);
    }

    // ---- kick off ----
    resize();
    // Mobile URL bars fire resize repeatedly while scrolling; rebuild the
    // particles once the size settles.
    let resizeTimer = 0;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, RESIZE_DEBOUNCE_MS);
    };
    window.addEventListener('resize', onResize);

    // Pause the loop while the page is hidden (background tab, minimised
    // window) and pick it up again when it is visible. Reduced motion has no
    // loop, so its still frame is left alone.
    function startLoop() {
      if (!running || reducedMotion || document.hidden || rafId) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(frame);
    }
    function pauseLoop() {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    const onVisibilityChange = () => (document.hidden ? pauseLoop() : startLoop());
    document.addEventListener('visibilitychange', onVisibilityChange);

    startLoop();

    return () => {
      stop();
      clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      try {
        ctx.clearRect(0, 0, width, height);
      } catch (e) {
        /* noop */
      }
    };
  }, [effect, ghostCount, intensity, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: -1,
        display: 'block',
        background: 'transparent',
      }}
    />
  );
}
