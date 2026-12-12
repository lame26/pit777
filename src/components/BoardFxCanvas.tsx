import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { GRID_COLS, GRID_ROWS } from '../engine/cloverEngine';

export interface BoardFxHandle {
  triggerPayline: (indices: number[], color: string) => void;
  triggerBeam: (fromIndex: number, toIndex: number, color: string, isBig?: boolean) => void;
  triggerBurst: (index: number, color: string, isBig?: boolean) => void;
  triggerSlash: (index: number, color: string) => void;
  triggerJackpot: () => void;
}

interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  coin: boolean;
}

interface FxPolyline {
  points: { x: number; y: number }[];
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

interface FxBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

interface FxRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FxSlash {
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
}

export const BoardFxCanvas = forwardRef<BoardFxHandle>(function BoardFxCanvas(_, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<FxParticle[]>([]);
  const polylinesRef = useRef<FxPolyline[]>([]);
  const beamsRef = useRef<FxBeam[]>([]);
  const ringsRef = useRef<FxRing[]>([]);
  const slashesRef = useRef<FxSlash[]>([]);

  const getCellCenter = (index: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const col = index % GRID_COLS;
    const row = Math.floor(index / GRID_COLS);
    return {
      x: ((col + 0.5) / GRID_COLS) * rect.width,
      y: ((row + 0.5) / GRID_ROWS) * rect.height,
    };
  };

  useImperativeHandle(ref, () => ({
    triggerPayline(indices, color) {
      const points = indices.map((idx) => getCellCenter(idx));
      if (points.length < 2) return;
      polylinesRef.current.push({
        points,
        color,
        life: 1,
        maxLife: 36,
        width: 7,
      });

      for (const pt of points) {
        for (let i = 0; i < 8; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.5 + Math.random() * 4.2;
          particlesRef.current.push({
            x: pt.x,
            y: pt.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1.5,
            size: 2.5 + Math.random() * 3,
            color: i % 2 === 0 ? '#FEF08A' : color,
            life: 1,
            maxLife: 28 + Math.random() * 14,
            coin: i % 2 === 0,
          });
        }
      }
    },

    triggerBeam(fromIndex, toIndex, color, isBig = false) {
      const from = getCellCenter(fromIndex);
      const to = getCellCenter(toIndex);
      beamsRef.current.push({
        x1: from.x,
        y1: from.y,
        x2: to.x,
        y2: to.y,
        color,
        life: 1,
        maxLife: isBig ? 26 : 19,
        width: isBig ? 4.5 : 3,
      });

      const count = isBig ? 20 : 10;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.4 + Math.random() * (isBig ? 4.8 : 3.2);
        particlesRef.current.push({
          x: to.x,
          y: to.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.4,
          size: 2 + Math.random() * 3,
          color: i % 3 === 0 ? '#FEF08A' : color,
          life: 1,
          maxLife: 24 + Math.random() * 14,
          coin: i % 3 === 0,
        });
      }
    },

    triggerBurst(index, color, isBig = false) {
      const pos = getCellCenter(index);
      const count = isBig ? 24 : 9;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.2 + Math.random() * (isBig ? 5 : 2.8);
        particlesRef.current.push({
          x: pos.x,
          y: pos.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          size: 2 + Math.random() * 3.2,
          color: i % 2 === 0 ? '#F59E0B' : color,
          life: 1,
          maxLife: 22 + Math.random() * 16,
          coin: i % 3 === 0,
        });
      }
      ringsRef.current.push({
        x: pos.x,
        y: pos.y,
        radius: 6,
        maxRadius: isBig ? 74 : 40,
        color,
        life: 1,
        maxLife: isBig ? 22 : 15,
      });
    },

    triggerSlash(index, color) {
      const pos = getCellCenter(index);
      slashesRef.current.push({ x: pos.x, y: pos.y, color, life: 1, maxLife: 22 });
      for (let i = 0; i < 20; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 4.8;
        particlesRef.current.push({
          x: pos.x,
          y: pos.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.4,
          size: 2.2 + Math.random() * 3.2,
          color: i % 2 === 0 ? '#FFFFFF' : color,
          life: 1,
          maxLife: 24 + Math.random() * 14,
          coin: false,
        });
      }
    },

    triggerJackpot() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const colors = ['#F59E0B', '#FEF08A', '#EF4444', '#22C55E', '#3B82F6'];
      for (let i = 0; i < 85; i++) {
        const x = rect.width * (0.1 + Math.random() * 0.8);
        const y = rect.height * (0.15 + Math.random() * 0.45);
        const angle = Math.random() * Math.PI * 2;
        const speed = 2.4 + Math.random() * 6.5;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 3.6,
          size: 3.2 + Math.random() * 3.5,
          color: colors[i % colors.length],
          life: 1,
          maxLife: 42 + Math.random() * 24,
          coin: i % 2 === 0,
        });
      }
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    const render = () => {
      const rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);

      // Draw Payline Lasers!
      for (let i = polylinesRef.current.length - 1; i >= 0; i--) {
        const pl = polylinesRef.current[i];
        pl.life -= 1 / pl.maxLife;
        if (pl.life <= 0) {
          polylinesRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.globalAlpha = Math.min(1, pl.life * 1.4);
        ctx.strokeStyle = pl.color;
        ctx.shadowColor = pl.color;
        ctx.shadowBlur = 16;
        ctx.lineWidth = pl.width * (0.6 + 0.4 * pl.life);
        ctx.beginPath();
        pl.points.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();

        // White bright core
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#FEF9C3';
        ctx.lineWidth = Math.max(2, pl.width * 0.36);
        ctx.stroke();

        // Node dots
        for (const pt of pl.points) {
          ctx.fillStyle = '#FEF08A';
          ctx.strokeStyle = pl.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Rings
      for (let i = ringsRef.current.length - 1; i >= 0; i--) {
        const r = ringsRef.current[i];
        r.life -= 1 / r.maxLife;
        if (r.life <= 0) {
          ringsRef.current.splice(i, 1);
          continue;
        }
        const t = 1 - r.life;
        const curRadius = r.radius + (r.maxRadius - r.radius) * t;
        ctx.save();
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = r.life * 0.85;
        ctx.lineWidth = 3 * r.life;
        ctx.beginPath();
        ctx.arc(r.x, r.y, curRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Beams
      for (let i = beamsRef.current.length - 1; i >= 0; i--) {
        const b = beamsRef.current[i];
        b.life -= 1 / b.maxLife;
        if (b.life <= 0) {
          beamsRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 12;
        ctx.globalAlpha = b.life;
        ctx.lineWidth = b.width * b.life;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        for (let s = 1; s < 5; s++) {
          const frac = s / 5;
          const jitter = (Math.random() - 0.5) * 14;
          ctx.lineTo(
            b.x1 + (b.x2 - b.x1) * frac + jitter,
            b.y1 + (b.y2 - b.y1) * frac + jitter,
          );
        }
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.restore();
      }

      // Slashes
      for (let i = slashesRef.current.length - 1; i >= 0; i--) {
        const s = slashesRef.current[i];
        s.life -= 1 / s.maxLife;
        if (s.life <= 0) {
          slashesRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 16;
        ctx.globalAlpha = s.life;
        ctx.lineWidth = 6 * s.life;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.x - 30, s.y + 30);
        ctx.lineTo(s.x + 30, s.y - 30);
        ctx.stroke();
        ctx.restore();
      }

      // Coins & particles
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.life -= 1 / p.maxLife;
        if (p.life <= 0) {
          particlesRef.current.splice(i, 1);
          continue;
        }
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.18;
        p.vx *= 0.985;

        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.coin ? '#F59E0B' : p.color;
        if (p.coin) {
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.size * 1.1, p.size * 0.78, p.life * 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="board-fx-canvas" aria-hidden="true" />;
});
