"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hue: "brand" | "neon";
}

function isDarkMode(): boolean {
  return document.documentElement.classList.contains("dark");
}

/** ذرات نورانی متصل با خطوط دیجیتالی — پس‌زمینهٔ کل سایت */
export function ParticlesBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reduceMotion) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let running = true;
    let particles: Particle[] = [];
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      const count = Math.min(70, Math.floor(window.innerWidth / 22));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.35 * dpr,
        vy: (Math.random() - 0.5) * 0.35 * dpr,
        r: (Math.random() * 1.6 + 0.8) * dpr,
        hue: Math.random() > 0.5 ? "brand" : "neon",
      }));
    };

    const step = () => {
      if (!running) return;
      const dark = isDarkMode();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const linkDist = 130 * dpr;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.hue === "brand"
          ? (dark ? "rgba(167,139,250,0.5)" : "rgba(124,58,237,0.28)")
          : (dark ? "rgba(34,211,238,0.42)" : "rgba(8,145,178,0.26)");
        ctx.fill();
      }

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < linkDist) {
            const alpha = (1 - dist / linkDist) * (dark ? 0.14 : 0.1);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle =
              a.hue === "brand"
                ? `rgba(139,92,246,${alpha})`
                : `rgba(34,211,238,${alpha})`;
            ctx.lineWidth = dpr * 0.7;
            ctx.stroke();
          }
        }
      }
      raf = requestAnimationFrame(step);
    };

    const onVisibility = () => {
      running = !document.hidden;
      if (running) raf = requestAnimationFrame(step);
      else cancelAnimationFrame(raf);
    };

    resize();
    raf = requestAnimationFrame(step);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reduceMotion]);

  if (reduceMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none"
    />
  );
}

const RAIN_CHARS = ["{", "}", ";", "(", ")", "=", ">", "<", "/", "*", "[", "]", "+", "-", "0", "1", "c", "f", "i", "r", "w", "n", "t"];

/** بارش کاراکترهای کدنویسی در پس‌زمینهٔ هیرو */
export function CodeRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reduceMotion) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let visible = true;
    const fontSize = 14;
    let columns = 0;
    let drops: number[] = [];
    let speeds: number[] = [];
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      const w = rect?.width ?? window.innerWidth;
      const h = rect?.height ?? window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      columns = Math.max(10, Math.floor(w / 22));
      drops = Array.from({ length: columns }, () => Math.random() * -60);
      speeds = Array.from({ length: columns }, () => 0.6 + Math.random() * 1.2);
    };

    let frame = 0;
    const step = () => {
      if (!visible) return;
      frame += 1;
      if (frame % 3 !== 0) {
        raf = requestAnimationFrame(step);
        return;
      }
      const dark = isDarkMode();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = dark ? "rgba(5,6,15,0.14)" : "rgba(244,245,251,0.2)";
      ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      ctx.font = `${fontSize}px ui-monospace, monospace`;

      for (let i = 0; i < columns; i++) {
        const ch = RAIN_CHARS[Math.floor(Math.random() * RAIN_CHARS.length)];
        const x = i * 22 + 6;
        const y = drops[i] * fontSize;
        ctx.fillStyle =
          i % 3 === 0
            ? (dark ? "rgba(34,211,238,0.5)" : "rgba(8,145,178,0.3)")
            : (dark ? "rgba(167,139,250,0.45)" : "rgba(124,58,237,0.26)");
        ctx.fillText(ch, x, y);
        drops[i] += speeds[i];
        if (y > canvas.height / dpr && Math.random() > 0.975) drops[i] = 0;
      }
      raf = requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? false;
        if (visible) raf = requestAnimationFrame(step);
        else cancelAnimationFrame(raf);
      },
      { threshold: 0.02 }
    );

    resize();
    observer.observe(canvas);
    window.addEventListener("resize", resize);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [reduceMotion]);

  if (reduceMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none"
    />
  );
}
