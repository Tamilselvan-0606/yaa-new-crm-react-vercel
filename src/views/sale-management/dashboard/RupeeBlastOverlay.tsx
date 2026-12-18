import React, { useEffect, useRef, useState } from 'react';

export interface RupeeBlastOverlayProps {
  /** Maximum duration in ms before the overlay unmounts. */
  durationMs?: number;
  /** Optional callback invoked once the blast finishes. */
  onComplete?: () => void;
}

type CoinVariant = 'gold' | 'bimetallic' | 'warm-gold';

interface CoinParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  radius: number;
  thickness: number;
  tilt: number;
  tiltSpeed: number;
  spin: number;
  spinSpeed: number;
  flipAxis: number;
  variant: CoinVariant;
  delayMs: number;
  alpha: number;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

const COIN_PALETTES: Record<
  CoinVariant,
  {
    rimDark: string;
    rimMid: string;
    faceLight: string;
    faceMid: string;
    faceDark: string;
    innerRing: string;
    symbolColor: string;
    symbolHighlight: string;
    coreLight?: string;
    coreDark?: string;
  }
> = {
  gold: {
    rimDark: '#78350F',
    rimMid: '#D97706',
    faceLight: '#FEF9C3',
    faceMid: '#FBBF24',
    faceDark: '#B45309',
    innerRing: 'rgba(120, 53, 15, 0.45)',
    symbolColor: '#78350F',
    symbolHighlight: 'rgba(254, 249, 195, 0.85)',
  },
  'warm-gold': {
    rimDark: '#7C2D12',
    rimMid: '#EA580C',
    faceLight: '#FDE68A',
    faceMid: '#F59E0B',
    faceDark: '#9A3412',
    innerRing: 'rgba(124, 45, 18, 0.42)',
    symbolColor: '#7C2D12',
    symbolHighlight: 'rgba(254, 243, 199, 0.8)',
  },
  bimetallic: {
    rimDark: '#78350F',
    rimMid: '#D97706',
    faceLight: '#FDE68A',
    faceMid: '#F59E0B',
    faceDark: '#B45309',
    innerRing: 'rgba(71, 85, 105, 0.45)',
    symbolColor: '#334155',
    symbolHighlight: 'rgba(255, 255, 255, 0.9)',
    coreLight: '#F8FAFC',
    coreDark: '#94A3B8',
  },
};

const SPARK_COLORS = ['#FDE047', '#FBBF24', '#F59E0B', '#C4B5FD', '#FFFFFF'];

const DEFAULT_CANVAS_FONT_FAMILY =
  'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

/** Draw a single minted 3D tumbling Indian Rupee coin with extruded rim, inner ring, embossed symbol, and glint. */
function drawCoin(
  ctx: CanvasRenderingContext2D,
  coin: CoinParticle,
  fontFamily: string,
): void {
  const palette = COIN_PALETTES[coin.variant];
  const cosTilt = Math.cos(coin.tilt);
  const absTilt = Math.abs(cosTilt);
  const squashY = Math.max(0.14, absTilt);
  const r = coin.radius;

  ctx.save();
  ctx.globalAlpha = coin.alpha;
  ctx.translate(coin.x, coin.y);
  ctx.rotate(coin.flipAxis);

  // 1. Extruded 3D metallic rim (visible whenever coin is tilted away from camera)
  const rimOffset = (1 - squashY) * coin.thickness * (cosTilt >= 0 ? 1 : -1);
  if (Math.abs(rimOffset) > 0.35) {
    ctx.save();
    ctx.translate(0, rimOffset);
    ctx.scale(1, squashY);
    const rimGrad = ctx.createLinearGradient(-r, 0, r, 0);
    rimGrad.addColorStop(0, palette.rimDark);
    rimGrad.addColorStop(0.35, palette.rimMid);
    rimGrad.addColorStop(0.65, palette.faceMid);
    rimGrad.addColorStop(1, palette.rimDark);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = rimGrad;
    ctx.fill();
    ctx.restore();
  }

  // 2. Main coin face
  ctx.scale(1, squashY);
  ctx.rotate(coin.spin);

  // Soft drop shadow for depth separation
  ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  // Dynamic metallic sheen that shifts as the coin tilts toward/away from overhead light
  const sheenShift = cosTilt * r * 0.45;
  const faceGrad = ctx.createLinearGradient(-r, -r + sheenShift, r, r - sheenShift);
  faceGrad.addColorStop(0, palette.faceLight);
  faceGrad.addColorStop(0.42, palette.faceMid);
  faceGrad.addColorStop(0.82, palette.faceDark);
  faceGrad.addColorStop(1, palette.faceMid);

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = faceGrad;
  ctx.fill();

  // Clear shadow before inner details
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Outer crisp specular rim stroke
  ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.stroke();

  // 3. Bimetallic silver inner disc (₹10 coin look) or minted gold recessed ring
  if (coin.variant === 'bimetallic' && palette.coreLight && palette.coreDark) {
    const coreRadius = r * 0.68;
    const coreGrad = ctx.createLinearGradient(-coreRadius, -coreRadius, coreRadius, coreRadius);
    coreGrad.addColorStop(0, palette.coreLight);
    coreGrad.addColorStop(0.55, '#E2E8F0');
    coreGrad.addColorStop(1, palette.coreDark);
    ctx.beginPath();
    ctx.arc(0, 0, coreRadius, 0, Math.PI * 2);
    ctx.fillStyle = coreGrad;
    ctx.fill();
    ctx.lineWidth = Math.max(0.8, r * 0.05);
    ctx.strokeStyle = palette.innerRing;
    ctx.stroke();
  } else {
    // Milled/beveled inner mint ring
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(0.8, r * 0.055);
    ctx.strokeStyle = palette.innerRing;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.73, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(0.6, r * 0.035);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.stroke();
  }

  // 4. Stamped/embossed ₹ Rupee symbol
  const fontSize = Math.round(r * 1.08);
  ctx.font = `900 ${fontSize}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Emboss highlight below-right
  ctx.fillStyle = palette.symbolHighlight;
  ctx.fillText('₹', 0.7, 1.4);

  // Emboss stamped face
  ctx.fillStyle = palette.symbolColor;
  ctx.fillText('₹', 0, 0.6);

  // 5. Specular flash streak when coin faces the light cleanly
  if (absTilt > 0.78) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.clip();
    const glintAlpha = (absTilt - 0.78) * 1.45;
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.42, glintAlpha).toFixed(2)})`;
    ctx.rotate(-0.55);
    ctx.fillRect(-r * 0.25, -r * 1.3, r * 0.34, r * 2.6);
    ctx.restore();
  }

  ctx.restore();
}

function createCoins(originX: number, originY: number, viewportW: number, viewportH: number): CoinParticle[] {
  const coins: CoinParticle[] = [];
  const scaleFactor = Math.max(0.75, Math.min(1.25, viewportW / 1280));
  const totalCoins = 68;

  for (let i = 0; i < totalCoins; i++) {
    const isSecondaryWave = i >= 44;
    // Shoot mostly upward & wide outward in a celebratory coin eruption cone, plus full-circle scatter
    const spreadNorm = (i * 0.61803398875) % 1;
    const isWide = i % 5 === 0;
    const angle = isWide
      ? spreadNorm * Math.PI * 2
      : -Math.PI * 0.94 + spreadNorm * Math.PI * 0.88; // wide upward fountain cone

    const speed = (isSecondaryWave ? 10 : 7.5) + ((i * 29) % 14) * scaleFactor;
    const vx = Math.cos(angle) * speed * (1.15 + ((i * 7) % 5) * 0.08);
    const vy = Math.sin(angle) * speed - (isSecondaryWave ? 4.5 : 3.2) * (viewportH > 700 ? 1 : 0.85);

    const variant: CoinVariant =
      i % 5 === 0 ? 'bimetallic' : i % 3 === 0 ? 'warm-gold' : 'gold';

    const radius = Math.round((12 + ((i * 11) % 11)) * (viewportW < 640 ? 0.84 : 1));

    coins.push({
      x: originX + (((i * 17) % 24) - 12),
      y: originY + (((i * 13) % 16) - 8),
      vx,
      vy,
      gravity: 0.42 + ((i * 7) % 12) * 0.014,
      drag: 0.991,
      radius,
      thickness: Math.max(3, Math.round(radius * 0.26)),
      tilt: ((i * 37) % 628) / 100,
      tiltSpeed: (i % 2 === 0 ? 1 : -1) * (0.12 + ((i * 19) % 14) * 0.011),
      spin: ((i * 53) % 628) / 100,
      spinSpeed: (i % 2 === 0 ? -1 : 1) * (0.03 + ((i * 11) % 9) * 0.008),
      flipAxis: (((i * 41) % 120) - 60) * (Math.PI / 180),
      variant,
      delayMs: isSecondaryWave ? 75 + (i % 6) * 18 : (i % 5) * 14,
      alpha: 1,
    });
  }

  return coins;
}

function createSparkles(originX: number, originY: number): SparkleParticle[] {
  return Array.from({ length: 34 }, (_, i) => {
    const angle = (i / 34) * Math.PI * 2 + (i % 3) * 0.12;
    const speed = 5 + ((i * 17) % 12);
    return {
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed * 1.25,
      vy: Math.sin(angle) * speed - 2.5,
      size: 2 + (i % 3) * 1.2,
      life: 0,
      maxLife: 24 + (i % 14),
      color: SPARK_COLORS[i % SPARK_COLORS.length],
    };
  });
}

/**
 * Celebratory full-viewport non-blocking 3D metallic Rupee coin blast played when the dashboard opens.
 */
export const RupeeBlastOverlay: React.FC<RupeeBlastOverlayProps> = ({
  durationMs = 2500,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [isVisible, setIsVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (!isVisible) {
      onCompleteRef.current?.();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const originX = vw * (vw >= 1024 ? 0.56 : 0.5);
    const originY = vh * 0.34;

    const coins = createCoins(originX, originY, vw, vh);
    const sparkles = createSparkles(originX, originY);
    const baseFontFamily =
      window
        .getComputedStyle(document.documentElement)
        .getPropertyValue('--font-family-base')
        .trim() || DEFAULT_CANVAS_FONT_FAMILY;

    let rafId = 0;
    let startDelayTimer = 0;
    let startTs: number | null = null;
    let prevTs: number | null = null;

    const renderFrame = (now: number) => {
      if (startTs === null || prevTs === null) {
        startTs = now;
        prevTs = now;
      }
      const elapsedMs = now - startTs;
      const dt = elapsedMs === 0 ? 1 : Math.min(2.2, (now - prevTs) / 16.6667);
      prevTs = now;

      const width = window.innerWidth;
      const height = window.innerHeight;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Epicenter golden flash & expanding shockwave ring during first 480ms
      if (elapsedMs < 480) {
        const p = elapsedMs / 480;
        const easeOut = 1 - Math.pow(1 - p, 3);

        const glowRadius = 20 + easeOut * 165;
        const glowGrad = ctx.createRadialGradient(originX, originY, 0, originX, originY, glowRadius);
        glowGrad.addColorStop(0, `rgba(254, 240, 138, ${(0.55 * (1 - p)).toFixed(3)})`);
        glowGrad.addColorStop(0.5, `rgba(245, 158, 11, ${(0.28 * (1 - p)).toFixed(3)})`);
        glowGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(originX, originY, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(originX, originY, 16 + easeOut * 190, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(251, 191, 36, ${(0.75 * (1 - p)).toFixed(3)})`;
        ctx.lineWidth = Math.max(1, 3.5 * (1 - p));
        ctx.stroke();
      }

      // Metallic glint sparkles
      for (let i = 0; i < sparkles.length; i++) {
        const s = sparkles[i];
        s.life += dt;
        if (s.life >= s.maxLife) continue;
        s.vx *= Math.pow(0.96, dt);
        s.vy = s.vy * Math.pow(0.96, dt) + 0.16 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        const alpha = Math.max(0, 1 - s.life / s.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3D tumbling Rupee coins with true parabolic ballistic physics
      const fadeStartMs = durationMs - 550;
      let anyCoinVisible = false;

      for (let i = 0; i < coins.length; i++) {
        const coin = coins[i];
        if (elapsedMs < coin.delayMs) {
          anyCoinVisible = true;
          continue;
        }

        coin.vx *= Math.pow(coin.drag, dt);
        coin.vy = coin.vy * Math.pow(coin.drag, dt) + coin.gravity * dt;
        coin.x += coin.vx * dt;
        coin.y += coin.vy * dt;
        coin.tilt += coin.tiltSpeed * dt;
        coin.spin += coin.spinSpeed * dt;

        if (elapsedMs > fadeStartMs) {
          coin.alpha = Math.max(0, 1 - (elapsedMs - fadeStartMs) / 550);
        }

        if (
          coin.alpha > 0.01 &&
          coin.y - coin.radius < height + 40 &&
          coin.x + coin.radius > -40 &&
          coin.x - coin.radius < width + 40
        ) {
          anyCoinVisible = true;
          drawCoin(ctx, coin, baseFontFamily);
        }
      }

      ctx.restore();

      if (elapsedMs < durationMs && (anyCoinVisible || elapsedMs < 350)) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        setIsVisible(false);
        onCompleteRef.current?.();
      }
    };

    // Wait briefly so browser refresh / first paint settles before launching the coin burst
    startDelayTimer = window.setTimeout(() => {
      rafId = requestAnimationFrame(renderFrame);
    }, 120);

    return () => {
      window.clearTimeout(startDelayTimer);
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [durationMs, isVisible]);

  if (!isVisible) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-50 pointer-events-none select-none"
    />
  );
};
