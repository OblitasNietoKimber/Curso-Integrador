import { useEffect, useRef } from 'react';

type Snowflake = { x: number; y: number; size: number; angle: number; born: number; drift: number };

/** Copos decorativos: sólo se dibujan mientras hay partículas vivas. */
export function SnowTrail() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const context = canvas?.getContext('2d');
    if (!canvas || !host || !context) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointer = window.matchMedia('(any-pointer: fine)');
    let particles: Snowflake[] = [];
    let frame = 0;
    let width = 0;
    let height = 0;
    let lastSpawn = 0;
    const resize = () => {
      const bounds = host.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const draw = (now: number) => {
      context.clearRect(0, 0, width, height);
      particles = particles.filter(p => now - p.born < 1100);
      for (const p of particles) {
        const life = (now - p.born) / 1100;
        context.save();
        context.translate(p.x + p.drift * life, p.y + 33 * life);
        context.rotate(p.angle + life * .9);
        context.globalAlpha = .92 * (1 - life);
        context.lineWidth = 1.15;
        context.lineCap = 'round';
        context.shadowColor = '#0a75b1';
        context.shadowBlur = 5;
        context.strokeStyle = '#e4faff';
        context.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = i * Math.PI / 3;
          const x = Math.cos(angle) * p.size;
          const y = Math.sin(angle) * p.size;
          context.moveTo(0, 0);
          context.lineTo(x, y);
          for (const side of [-1, 1]) {
            const branch = angle + side * .72;
            context.moveTo(x * .58, y * .58);
            context.lineTo(x * .58 - Math.cos(branch) * p.size * .31,
              y * .58 - Math.sin(branch) * p.size * .31);
          }
        }
        context.stroke();
        context.restore();
      }
      frame = particles.length ? requestAnimationFrame(draw) : 0;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || motion.matches || !pointer.matches) return;
      const now = performance.now();
      if (now - lastSpawn < 35) return;
      lastSpawn = now;
      const bounds = host.getBoundingClientRect();
      for (let i = 0; i < 2; i++) {
        particles.push({ x: event.clientX - bounds.left + (Math.random() - .5) * 24,
          y: event.clientY - bounds.top + (Math.random() - .5) * 18,
          size: 4 + Math.random() * 5, angle: Math.random() * Math.PI,
          born: now, drift: (Math.random() - .5) * 30 });
      }
      particles = particles.slice(-40);
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const clear = () => {
      particles = [];
      cancelAnimationFrame(frame);
      frame = 0;
      context.clearRect(0, 0, width, height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    host.addEventListener('pointermove', move);
    motion.addEventListener('change', clear);
    pointer.addEventListener('change', clear);
    return () => {
      clear();
      observer.disconnect();
      host.removeEventListener('pointermove', move);
      motion.removeEventListener('change', clear);
      pointer.removeEventListener('change', clear);
    };
  }, []);
  return <canvas ref={canvasRef} className="snow-trail" aria-hidden="true" />;
}
