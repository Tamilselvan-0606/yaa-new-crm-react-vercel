/**
 * Opening splash: the YAA bird flies in, folds into the logo, hovers until the app has loaded, then flies off.
 *
 * Plain JavaScript, run by index.html before the app's code downloads, so the bird is the first thing on screen.
 * The app controls it through window.yaaSplash (src/utils/splash.ts).
 *
 * It plays when any page is opened or refreshed, and when signing in. With reduced motion turned on in the
 * device settings, the logo stays still and fades instead.
 */
(function () {
  'use strict';

  // ── Timings (ms) ────────────────────────────────────────────────────────────

  const FLY_IN = 1700;
  const SETTLED = 2000;
  const EARLIEST_EXIT = 2400;
  const EXIT = 800;
  /** Lets the first page render underneath, so take-off stays smooth. */
  const MOUNT_GRACE = 300;
  /** A slow frame pauses the flight instead of making the bird jump. */
  const MAX_FRAME = 32;
  /** Shortest time the still logo is shown (reduced motion). */
  const STILL_HOLD = 400;

  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const smooth = (v) => {
    const t = clamp01(v);
    return t * t * (3 - 2 * t);
  };

  // ── Artwork (logo coordinates, 1932 × 1932) ─────────────────────────────────

  const ART = 1932;
  const CENTER = ART / 2;


  const WING_FILL = {
    from: [252, 118],
    to: [1515, 707],
    stops: [
      [0.02, '#03c1c3'], [0.15, '#03bcc1'], [0.27, '#03b7be'], [0.4, '#03b2bc'], [0.52, '#03abb8'],
      [0.65, '#03a3b3'], [0.77, '#0298ab'], [0.9, '#028ca2'], [0.98, '#02839c'],
    ],
  };

  // Painted in this order, back to front. The shoulder never moves; it runs under
  // its neighbours so no hairline shows at the joins.
  const PANELS = [
    {
      id: 'farWing',
      d: 'M789 1018Q794 1009 804 1012L1313 1162Q1310 1166 1306 1169L438 1660Q434 1661 435 1658Z',
      from: [461, -266],
      to: [-370, 213],
      stops: [
        [0.02, '#012135'], [0.15, '#023246'], [0.27, '#024359'], [0.4, '#02546b'], [0.52, '#02657c'],
        [0.65, '#02748b'], [0.77, '#028096'], [0.9, '#028aa0'], [0.98, '#0290a6'],
      ],
    },
    {
      id: 'underwing',
      d: 'M139 272L632 908Q652 932 680 941L1256 1136L1262 1126L705 692Z',
      from: [236, 46],
      to: [1374, 267],
      stops: [
        [0.02, '#02909f'], [0.15, '#027f91'], [0.27, '#026e82'], [0.4, '#025e74'], [0.52, '#025168'],
        [0.65, '#024961'], [0.77, '#01455c'], [0.9, '#014158'], [0.98, '#013f55'],
      ],
    },
    {
      id: 'shoulder',
      d: 'M1139 699L1150 700L1352 1030L1357 1050L1320 1152Q1317 1158 1313 1162L1288 1155L1256 1136L1240 1118L1131 712Z',
      ...WING_FILL,
    },
    {
      id: 'wing',
      d: 'M139 272Q140 271 143 272L1005 523Q1034 532 1051 558L1139 699L1256 1136Z',
      ...WING_FILL,
    },
    {
      id: 'body',
      d: 'M1139 699L1428 423Q1434 418 1440 416L1448 418L1520 621L1514 623L1357 1050Z',
      from: [269, -384],
      to: [-38, 54],
      stops: [
        [0.02, '#ffc904'], [0.27, '#ffc205'], [0.4, '#febd05'], [0.52, '#fcb705'],
        [0.65, '#f7af05'], [0.77, '#efa605'], [0.9, '#e89e05'], [0.98, '#e39905'],
      ],
    },
    {
      id: 'beak',
      d: 'M1440 416Q1446 414 1453 416L1797 506Q1799 507 1797 508L1514 623Z',
      from: [117, 664],
      to: [150, 851],
      stops: [[0.02, '#fdb601'], [0.52, '#feb103'], [0.65, '#fdae03'], [0.77, '#fbaa04'], [0.98, '#f7a007']],
    },
  ];

  // Joints: the wing hinges on SHOULDER_TOP–ROOT, with TIP travelling around ROOT.
  const SHOULDER_TOP = [1139, 699];
  const ROOT = [1256, 1136];
  const TIP = [139, 272];
  const FAR_ROOT = [1313, 1162];
  const FAR_TIP = [435, 1660];

  // ── Wing motion ─────────────────────────────────────────────────────────────

  const WING_BEATS = 4;

  /** Wing position: 1 is fully raised, 0 is the logo pose, -1 is fully lowered. */
  const wingBeat = (clock, exitAt) => {
    if (exitAt >= 0 && clock > exitAt) {
      // Lift, then two strong strokes while accelerating away.
      const t = clamp01((clock - exitAt) / EXIT);
      return Math.sin(t * Math.PI * 4) * smooth(t / 0.15);
    }
    if (clock < SETTLED) {
      const phase = 1 - Math.pow(1 - clock / SETTLED, 1.6);
      const strength = 1 - 0.75 * smooth((clock - 900) / (SETTLED - 900));
      return Math.sin(phase * WING_BEATS * Math.PI * 2) * strength;
    }
    // Gentle hover while the app is still loading.
    const idle = clock - EARLIEST_EXIT;
    return idle > 0 ? Math.sin((idle / 1500) * Math.PI * 2) * 0.22 * smooth(idle / 600) : 0;
  };

  const wingAngle = (w) => ((40 * w - 14 * w * w) * Math.PI) / 180;
  const wingLength = (w) => 1 - 0.1 * w * w;

  /** CSS matrix for x' = a·x + b·y, y' = c·x + d·y that keeps `fixed` in place. */
  const matrix = (a, b, c, d, fixed, unit) => {
    const px = fixed[0] - CENTER;
    const py = fixed[1] - CENTER;
    const tx = (px - (a * px + b * py)) * unit;
    const ty = (py - (c * px + d * py)) * unit;
    return `matrix(${[a, c, b, d, tx, ty].map(n => n.toFixed(5)).join(',')})`;
  };

  /** Turns a panel about `root`, stretching along and across its root→tip axis. */
  const swing = (root, tip, angle, along, across, unit) => {
    const axis = Math.atan2(tip[1] - root[1], tip[0] - root[0]);
    const c0 = Math.cos(axis);
    const s0 = Math.sin(axis);
    const c1 = Math.cos(axis + angle);
    const s1 = Math.sin(axis + angle);
    return matrix(
      c1 * along * c0 + s1 * across * s0,
      c1 * along * s0 - s1 * across * c0,
      s1 * along * c0 - c1 * across * s0,
      s1 * along * s0 + c1 * across * c0,
      root,
      unit,
    );
  };

  const poseWing = (w, unit) => {
    const angle = wingAngle(w);
    const len = wingLength(w);
    const rx = TIP[0] - ROOT[0];
    const ry = TIP[1] - ROOT[1];
    // Solve the map that keeps the hinge still and carries the tip to its new place.
    const hx = ROOT[0] - SHOULDER_TOP[0];
    const hy = ROOT[1] - SHOULDER_TOP[1];
    const ux = TIP[0] - SHOULDER_TOP[0];
    const uy = TIP[1] - SHOULDER_TOP[1];
    const vx = ROOT[0] + (rx * Math.cos(angle) - ry * Math.sin(angle)) * len - SHOULDER_TOP[0];
    const vy = ROOT[1] + (rx * Math.sin(angle) + ry * Math.cos(angle)) * len - SHOULDER_TOP[1];
    const det = hx * uy - ux * hy;
    return matrix(
      (hx * uy - vx * hy) / det,
      (vx * hx - hx * ux) / det,
      (hy * uy - vy * hy) / det,
      (vy * hx - hy * ux) / det,
      SHOULDER_TOP,
      unit,
    );
  };

  const POSES = {
    wing: (clock, exitAt, unit) => poseWing(wingBeat(clock, exitAt), unit),
    underwing: (clock, exitAt, unit) => {
      const w = wingBeat(clock, exitAt);
      return swing(ROOT, TIP, wingAngle(w), wingLength(w), 1 + 0.3 * w - 0.25 * w * w, unit);
    },
    // Trails the main wing slightly.
    farWing: (clock, exitAt, unit) => {
      const w = wingBeat(Math.max(0, clock - 50), exitAt);
      return swing(FAR_ROOT, FAR_TIP, wingAngle(w) * 0.4, 1 - 0.06 * w * w, 1 - 0.12 * w * w, unit);
    },
  };

  // ── Background effects ──────────────────────────────────────────────────────

  const TEAL = '#03BCC1';
  const DEEP = '#027F91';
  const AMBER = '#FFC205';

  // x and y are fractions of the screen; depth 1 is closest and moves fastest.
  const STREAKS = [
    { x: 0.1, y: 0.16, length: 0.42, depth: 0.7, color: TEAL },
    { x: 0.75, y: 0.25, length: 0.3, depth: 1, color: AMBER },
    { x: 0.45, y: 0.33, length: 0.5, depth: 0.85, color: TEAL },
    { x: 1.0, y: 0.42, length: 0.36, depth: 0.6, color: DEEP },
    { x: 0.2, y: 0.57, length: 0.46, depth: 1, color: TEAL },
    { x: 0.85, y: 0.64, length: 0.34, depth: 0.75, color: AMBER },
    { x: 0.5, y: 0.73, length: 0.5, depth: 0.9, color: DEEP },
    { x: 0.05, y: 0.84, length: 0.32, depth: 0.65, color: TEAL },
  ];

  const PAPERS = [
    { x: 0.12, y: 0.2, size: 20, depth: 0.5, spin: 1, color: TEAL, d: 'M0 4L20 0L9 20Z' },
    { x: 0.7, y: 0.14, size: 14, depth: 0.35, spin: -1.3, color: AMBER, d: 'M2 0L20 9L0 20Z' },
    { x: 0.95, y: 0.31, size: 24, depth: 0.7, spin: 0.8, color: DEEP, d: 'M0 12L18 0L20 18Z' },
    { x: 0.33, y: 0.3, size: 11, depth: 0.3, spin: 1.6, color: AMBER, d: 'M0 4L20 0L9 20Z' },
    { x: 0.08, y: 0.66, size: 15, depth: 0.4, spin: -1, color: DEEP, d: 'M2 0L20 9L0 20Z' },
    { x: 0.82, y: 0.7, size: 21, depth: 0.6, spin: 1.2, color: TEAL, d: 'M0 12L18 0L20 18Z' },
    { x: 0.45, y: 0.8, size: 13, depth: 0.35, spin: -0.9, color: AMBER, d: 'M0 4L20 0L9 20Z' },
    { x: 1.1, y: 0.86, size: 17, depth: 0.5, spin: 1, color: TEAL, d: 'M2 0L20 9L0 20Z' },
  ];

  const RIPPLES = [
    { size: 0.95, delay: 0, color: TEAL },
    { size: 1.25, delay: 180, color: AMBER },
  ];

  /** Distance flown, in screen widths: fast in, a slow drift while hovering, fast out. */
  const travelled = (clock, go) => {
    const away = 1 - clamp01(clock / FLY_IN);
    return 1.9 * (1 - away * away * away) + clock * 0.00004 + 1.6 * go * go;
  };

  /** Loops from the right edge back in, once an item of this width (0–1) has left on the left. */
  const wrap = (v, itemWidth) => {
    const loop = 1.15 + itemWidth;
    return ((((v + itemWidth) % loop) + loop) % loop) - itemWidth;
  };

  const measure = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    return {
      width,
      height,
      bird: Math.round(Math.min(width * 0.6, height * 0.45, 300)),
      ripple: Math.min(width, height),
      glow: Math.round(Math.min(Math.max(width * 1.7, height * 0.75), 1400)),
    };
  };

  // ── Markup ────────────────────────────────────────────────────────────────

  const FILL = 'position:absolute;inset:0;';
  const ITEM = 'position:absolute;left:0;opacity:0;will-change:transform,opacity;';
  const CENTERED = 'position:absolute;left:50%;top:50%;opacity:0;will-change:transform,opacity;';

  const effects = () => `
    <div data-part="glow" style="${CENTERED}"></div>
    <div style="${FILL}transform:rotate(-14deg) scale(1.15)">
      ${STREAKS.map((s, i) => `<div data-part="streak${i}" style="${ITEM}top:${s.y * 100}%;height:${s.depth > 0.8 ? 3 : 2}px;border-radius:2px;background:linear-gradient(90deg,${s.color}E6,${s.color}00)"></div>`).join('')}
    </div>
    ${PAPERS.map((p, i) => `<div data-part="paper${i}" style="${ITEM}top:${p.y * 100}%;width:${p.size}px;height:${p.size}px"><svg width="${p.size}" height="${p.size}" viewBox="0 0 20 20" style="display:block"><path d="${p.d}" fill="${p.color}"/></svg></div>`).join('')}
    ${RIPPLES.map((r, i) => `<div data-part="ripple${i}" style="${CENTERED}box-sizing:border-box;border:1.5px solid ${r.color};border-radius:50%"></div>`).join('')}`;

  const panel = p => `
    <div data-part="${p.id}" style="${FILL}will-change:transform">
      <svg width="100%" height="100%" viewBox="0 0 ${ART} ${ART}" style="display:block;max-width:none">
        <defs><linearGradient id="splash-${p.id}" gradientUnits="userSpaceOnUse" x1="${p.from[0]}" y1="${p.from[1]}" x2="${p.to[0]}" y2="${p.to[1]}">
          ${p.stops.map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`).join('')}
        </linearGradient></defs>
        <path d="${p.d}" fill="url(#splash-${p.id})"/>
      </svg>
    </div>`;

  // ── One flight ────────────────────────────────────────────────────────────

  let current = null; // the flight on screen
  let canExit = false;

  const play = (noFlight, fadeIn) => {
    const root = document.createElement('div');
    root.id = 'app-splash';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-label', 'Loading YaaERP');
    root.style.cssText = 'position:fixed;inset:0;z-index:100000;overflow:hidden';
    root.innerHTML = `
      <div data-part="backdrop" style="${FILL}background:#fff;will-change:opacity">${noFlight ? '' : effects()}</div>
      <div data-part="bird" style="${CENTERED}">${PANELS.map(panel).join('')}</div>`;

    const parts = {};
    root.querySelectorAll('[data-part]').forEach(el => {
      parts[el.dataset.part] = el;
    });

    let layout = measure();
    const resize = () => {
      layout = measure();
      const square = (name, size) => {
        const el = parts[name];
        if (!el) return;
        el.style.width = el.style.height = `${size}px`;
        el.style.marginLeft = el.style.marginTop = `${-size / 2}px`;
      };
      square('bird', layout.bird);
      if (noFlight) return;
      const { width, glow, ripple } = layout;
      square('glow', glow);
      parts.glow.style.background = [
        `radial-gradient(circle ${glow * 0.3}px at 63% 40%, rgba(255,194,5,.14), rgba(255,194,5,.05) 50%, rgba(255,194,5,0))`,
        `radial-gradient(circle ${glow * 0.42}px at 42% 54%, rgba(3,188,193,.2), rgba(3,188,193,.08) 50%, rgba(3,188,193,0))`,
      ].join(',');
      RIPPLES.forEach((r, i) => square(`ripple${i}`, Math.round(ripple * r.size)));
      STREAKS.forEach((s, i) => {
        parts[`streak${i}`].style.width = `${Math.min(s.length * width, 520)}px`;
      });
    };

    let previous = 0;
    let clock = 0;
    let exitAt = -1;
    let closed = false;

    const set = (name, transform, opacity) => {
      const el = parts[name];
      if (!el) return;
      if (transform !== null) el.style.transform = transform;
      if (opacity !== undefined) el.style.opacity = opacity.toFixed(3);
    };

    const drawFlight = (go) => {
      const { width, height, bird } = layout;
      const unit = bird / ART;
      for (const id in POSES) set(id, POSES[id](clock, exitAt, unit));

      const p = 1 - Math.pow(1 - clamp01(clock / FLY_IN), 3);
      const away = 1 - p;
      // The body rises as the wings push down.
      const lift = wingBeat(Math.max(0, clock - 60), exitAt) * bird * 0.05;
      let x = -(width / 2 + bird * 0.6) * away;
      let y = height * 0.3 * away - height * 0.07 * Math.sin(Math.PI * p) + lift;
      let scale = 0.5 + 0.5 * p;
      let tilt = -16 * away;
      if (exitAt >= 0) {
        const far = go * go * go;
        // Dips back a little before it launches.
        const crouch = Math.sin(Math.PI * clamp01(go / 0.45)) * (1 - go);
        x += (width / 2 + bird) * far - bird * 0.05 * crouch;
        y += -(height / 2 + bird) * far + bird * 0.05 * crouch;
        scale += 0.15 * far;
        tilt -= 20 * smooth(go);
      }
      set('bird', `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${tilt.toFixed(3)}deg) scale(${scale.toFixed(4)})`, 1);
    };

    const drawEffects = (go) => {
      const { width } = layout;
      const distance = travelled(clock, go);
      const speed = Math.max(1 - smooth(clock / FLY_IN), smooth(go * 2));
      STREAKS.forEach((s, i) => {
        const x = wrap(s.x - distance * s.depth, 0.65) * width;
        set(`streak${i}`, `translate3d(${x.toFixed(2)}px,0,0) scaleX(${(0.5 + 0.7 * speed).toFixed(4)})`,
          smooth(clock / 250) * speed * 0.6 * s.depth);
      });
      PAPERS.forEach((paper, i) => {
        const far = distance * paper.depth;
        const x = wrap(paper.x - far, 0.1) * width;
        const y = Math.sin(clock / 700 + i * 1.7) * 9;
        const turn = (far * 260 + clock * 0.018 + i * 47) * paper.spin;
        set(`paper${i}`, `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${turn.toFixed(2)}deg)`,
          smooth(clock / 500) * (0.2 + 0.35 * paper.depth));
      });
      RIPPLES.forEach((r, i) => {
        const t = clamp01((clock - FLY_IN + 250 - r.delay) / 1100);
        const out = 1 - Math.pow(1 - t, 3);
        set(`ripple${i}`, `scale(${(0.35 + 0.65 * out).toFixed(4)})`, t > 0 ? 0.4 * (1 - t) : 0);
      });
      set('glow', `scale(${(0.7 + 0.3 * smooth(clock / 1900) + 0.03 * Math.sin(clock / 900)).toFixed(4)})`,
        smooth(clock / 1200));
    };

    const finish = () => {
      closed = true;
      if (current === flight) current = null;
      window.removeEventListener('resize', resize);
      root.remove();
    };

    const tick = now => {
      if (closed) return;
      const before = wingBeat(clock, -1);
      clock += Math.min(previous ? now - previous : 0, MAX_FRAME);
      previous = now;

      if (exitAt < 0 && canExit) {
        // Leave only as the wing passes the logo pose, so a hovering wing never snaps.
        const level = before * wingBeat(clock, -1) <= 0;
        if (noFlight ? clock >= STILL_HOLD : clock >= EARLIEST_EXIT && level) exitAt = clock;
      }
      const go = exitAt < 0 ? 0 : clamp01((clock - exitAt) / EXIT);

      if (noFlight) {
        set('bird', null, smooth(clock / 250) * (1 - smooth(go / 0.6)));
      } else {
        drawFlight(go);
        drawEffects(go);
      }
      set('backdrop', null, 1 - smooth((go - 0.4) / 0.55));

      if (go >= 1) finish();
      else requestAnimationFrame(tick);
    };

    const flight = {
      leaving: () => exitAt >= 0,
      finish,
      cancel() {
        if (closed) return;
        closed = true;
        if (current === flight) current = null;
        window.removeEventListener('resize', resize);
        root.style.pointerEvents = 'none';
        root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = () => root.remove();
      },
    };
    current = flight;

    resize();
    window.addEventListener('resize', resize);
    document.body.appendChild(root);
    if (fadeIn) root.animate([{ opacity: 0 }, { opacity: 1 }], 200);
    requestAnimationFrame(tick);
  };

  // ── Control ───────────────────────────────────────────────────────────────

  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let holds = 0;
  let timer = 0;

  /** Keeps the bird hovering until the returned function is called. It leaves when nothing holds it any more. */
  const hold = () => {
    let held = true;
    holds += 1;
    canExit = false;
    window.clearTimeout(timer);
    return () => {
      if (!held) return;
      held = false;
      holds -= 1;
      if (holds > 0) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        canExit = true;
      }, MOUNT_GRACE);
    };
  };

  window.yaaSplash = {
    /** Shows the splash (or keeps the one on screen) until the returned function is called. */
    show() {
      if (current && current.leaving()) current.finish();
      if (!current) play(reducedMotion(), true);
      return hold();
    },
    /** Keeps the splash up until the returned function is called, but never brings it back once it is leaving. */
    extend() {
      return current && !current.leaving() ? hold() : () => {};
    },
    /** Takes the splash away at once, e.g. when signing in failed. */
    cancel() {
      if (current) current.cancel();
    },
  };

  // Opening or refreshing any page
  play(reducedMotion(), false);
  /** The app calls this once its first login check is done. */
  window.yaaSplash.ready = hold();
})();
