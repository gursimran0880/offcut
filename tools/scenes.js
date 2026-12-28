/** Draws the sample footage. Everything here is our own artwork, made from shapes. */
const W = 1280;
const H = 720;
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const noise = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function sky(g, stops) {
  const fill = g.createLinearGradient(0, 0, 0, H);
  stops.forEach(([at, colour]) => fill.addColorStop(at, colour));
  g.fillStyle = fill;
  g.fillRect(0, 0, W, H);
}
function disc(g, x, y, r, fill) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); }
function shape(g, fill, points) { g.fillStyle = fill; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
function stars(g, count, shift, limit, alpha = 1) {
  for (let i = 0; i < count; i++) {
    const depth = 0.3 + noise(i + 7) * 0.7;
    const x = (((noise(i) * W - shift * depth) % W) + W) % W;
    g.globalAlpha = alpha * depth;
    disc(g, x, noise(i + 99) * limit, 0.7 + depth * 1.3, '#f4ead0');
  }
  g.globalAlpha = 1;
}
function hills(g, base, height, colour, seed) {
  const points = [[0, H]];
  for (let x = 0; x <= W; x += 20) points.push([x, base - height * (0.5 + 0.5 * Math.sin(x / 170 + seed) * Math.cos(x / 310 + seed * 2))]);
  shape(g, colour, [...points, [W, H]]);
}
function planet(g, x, y, r, base, shade, marks) {
  disc(g, x, y, r, base);
  g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
  marks();
  disc(g, x + r * 0.42, y + r * 0.3, r * 1.12, shade);
  g.restore();
}
function earth(g, x, y, r, turn) {
  planet(g, x, y, r, '#3d8fa3', 'rgb(8 22 40 / 0.42)', () => {
    for (let i = 0; i < 9; i++) {
      const a = noise(i + 40) * 2 - 1;
      const px = x + (((noise(i + 3) * 3 + turn) % 3) - 1.5) * r;
      g.fillStyle = i % 3 ? '#e9c77b' : '#f6efdc';
      g.beginPath(); g.ellipse(px, y + a * r * 0.8, r * (0.2 + noise(i) * 0.34), r * (0.06 + noise(i + 9) * 0.13), a * 0.7, 0, TAU); g.fill();
    }
  });
}
function moon(g, x, y, r) {
  planet(g, x, y, r, '#e7dcc0', 'rgb(40 40 66 / 0.34)', () => {
    for (let i = 0; i < 16; i++) {
      const a = noise(i + 11) * TAU, d = Math.sqrt(noise(i + 21)) * r * 0.9, q = r * (0.05 + noise(i + 31) * 0.12);
      disc(g, x + Math.cos(a) * d, y + Math.sin(a) * d, q, '#cbbd9c');
      disc(g, x + Math.cos(a) * d + q * 0.16, y + Math.sin(a) * d + q * 0.16, q * 0.8, '#d8ccac');
    }
  });
}
function rocket(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  shape(g, '#c9442a', [[-34, 0], [-17, -58], [-17, -8]]);
  shape(g, '#a83420', [[34, 0], [17, -58], [17, -8]]);
  shape(g, '#f2e8cf', [[-17, 0], [-17, -190], [17, -190], [17, 0]]);
  shape(g, '#cfc3a4', [[5, 0], [5, -190], [17, -190], [17, 0]]);
  shape(g, '#24333f', [[-17, -96], [17, -96], [17, -112], [-17, -112]]);
  shape(g, '#ff6a3d', [[-17, -190], [0, -246], [17, -190]]);
  shape(g, '#24333f', [[-12, 0], [12, 0], [15, 9], [-15, 9]]);
  g.restore();
}
function flame(g, x, y, s, t) {
  const f = 1 + 0.14 * Math.sin(t * 47) + 0.08 * Math.sin(t * 83);
  shape(g, '#ff6a3d', [[x - 15 * s, y], [x + 15 * s, y], [x, y + 128 * s * f]]);
  shape(g, '#ffc857', [[x - 9 * s, y], [x + 9 * s, y], [x, y + 82 * s * f]]);
  shape(g, '#fff6df', [[x - 4 * s, y], [x + 4 * s, y], [x, y + 42 * s * f]]);
}

const scenes = {
  launch(g, t) {
    const lift = Math.max(0, t - 3);
    const rise = 9 * lift * lift + 14 * lift;
    const fire = ease((t - 2.2) / 0.6);
    const pan = ease((t - 5) / 6) * 120;
    sky(g, [[0, '#0d1b33'], [0.45, '#35456b'], [0.72, '#c8674c'], [0.9, '#f0a55b']]);
    stars(g, 90, 0, H * 0.45, 0.8);
    disc(g, 930, 560 + pan, 118, '#ffd58a');
    hills(g, 590 + pan, 90, '#6b3a4c', 1);
    hills(g, 640 + pan, 70, '#3d2a44', 3);
    const x = 520, pad = 626 + pan;
    g.fillStyle = '#1b1c33';
    for (let i = 0; i < 7; i++) { g.fillRect(x - 92, pad - 40 * i - 40, 40, 4); g.fillRect(x - 92, pad - 40 * i - 40, 4, 40); g.fillRect(x - 56, pad - 40 * i - 40, 4, 40); }
    g.fillRect(x - 56, pad - 188, 34 * (1 - ease((t - 1.6) / 0.8)), 6);
    const smoke = (count, spread, colour) => {
      for (let i = 0; i < count; i++) {
        const age = t - 2.2 - noise(i) * 3.4;
        if (age <= 0) continue;
        const side = noise(i + 50) * 2 - 1;
        disc(g, x + side * spread * ease(age / 5), pad + 6 - noise(i + 70) * 54 * ease(age / 3), 58 * ease(age / 2.2) * (0.5 + noise(i + 5)), colour);
      }
    };
    smoke(46, 640, '#d98a63');
    if (fire > 0) flame(g, x, pad - rise + 8, 1.15 * fire, t);
    rocket(g, x, pad - rise, 1.15);
    for (let i = 0; i < 26 && lift > 0; i++) {
      const height = i * 26;
      if (height < rise - 120) disc(g, x + Math.sin(i * 1.9 + t) * 6, pad - height, 17 + noise(i) * 13 + lift * 2, '#f3dcb8');
    }
    smoke(54, 520, '#f3dcb8');
    shape(g, '#15162a', [[0, H], [0, 654 + pan], [W, 640 + pan], [W, H]]);
  },
  voyage(g, t) {
    sky(g, [[0, '#080f20'], [1, '#13294a']]);
    stars(g, 240, t * 60, H);
    earth(g, 130 - t * 16, 640 + t * 8, 330 - t * 14, t * 0.05);
    moon(g, 1090 - t * 10, 190 + t * 3, 74 + t * 9);
    g.setLineDash([3, 15]); g.lineCap = 'round'; g.lineWidth = 4; g.strokeStyle = '#ecdcb0'; g.lineDashOffset = -t * 30;
    g.beginPath(); g.moveTo(250, 470); g.quadraticCurveTo(600, 170, 1020, 210); g.stroke(); g.setLineDash([]);
    const p = 0.24 + t * 0.052, q = 1 - p;
    const x = q * q * 250 + 2 * q * p * 600 + p * p * 1020, y = q * q * 470 + 2 * q * p * 170 + p * p * 210;
    const angle = Math.atan2(2 * q * (170 - 470) + 2 * p * (210 - 170), 2 * q * 350 + 2 * p * 420);
    g.save(); g.translate(x, y + Math.sin(t * 1.4) * 4); g.rotate(angle + Math.PI / 2);
    flame(g, 0, 60, 0.55, t);
    rocket(g, 0, 60, 0.62);
    g.restore();
  },
  landing(g, t) {
    sky(g, [[0, '#070b18'], [1, '#141b34']]);
    stars(g, 200, 0, H * 0.75);
    earth(g, 990, 250 - t * 6, 88, t * 0.04);
    hills(g, 560, 70, '#8f8a86', 2);
    hills(g, 604, 34, '#bdb5a3', 5);
    shape(g, '#e4d9bd', [[0, H], [0, 610], [W, 596], [W, H]]);
    [[180, 664, 70], [830, 676, 104], [1120, 640, 46], [520, 700, 38]].forEach(([x, y, r]) => {
      g.fillStyle = '#c5b998'; g.beginPath(); g.ellipse(x, y, r, r * 0.24, 0, 0, TAU); g.fill();
      g.fillStyle = '#a99d80'; g.beginPath(); g.ellipse(x, y - r * 0.05, r * 0.84, r * 0.15, 0, 0, TAU); g.fill();
    });
    const down = 1 - Math.pow(1 - clamp(t / 5.4), 2.4);
    const x = 460, y = 90 + down * 520;
    const landed = t > 5.2;
    if (!landed) flame(g, x, y - 26, 0.8 + 0.3 * down, t);
    if (t > 4) for (let i = 0; i < 34; i++) {
      const age = t - 4 - noise(i) * 1.3;
      if (age <= 0 || age > 3.4) continue;
      const side = noise(i + 60) * 2 - 1;
      g.globalAlpha = 0.75 * (1 - age / 3.4);
      disc(g, x + side * 330 * ease(age / 3), 612 - noise(i + 8) * 46 * ease(age / 2), 8 + 20 * ease(age), '#efe5cb');
    }
    g.globalAlpha = 1;
    g.save(); g.translate(x, y);
    g.strokeStyle = '#d7c9a2'; g.lineWidth = 6; g.lineCap = 'round';
    [[-1, 1], [1, 1]].forEach(([s]) => { g.beginPath(); g.moveTo(s * 34, -50); g.lineTo(s * 74, 0); g.moveTo(s * 60, 1); g.lineTo(s * 90, 1); g.stroke(); });
    shape(g, '#e7a93f', [[-48, -34], [-56, -72], [56, -72], [48, -34]]);
    shape(g, '#b97f28', [[14, -34], [18, -72], [56, -72], [48, -34]]);
    shape(g, '#f2e8cf', [[-40, -72], [-34, -128], [-14, -146], [20, -146], [38, -126], [42, -72]]);
    shape(g, '#cfc3a4', [[10, -72], [12, -146], [20, -146], [38, -126], [42, -72]]);
    shape(g, '#24333f', [[-24, -100], [-20, -122], [0, -122], [0, -100]]);
    g.restore();
    const plant = ease((t - 6.4) / 0.9);
    if (plant > 0) {
      g.fillStyle = '#f2e8cf'; g.fillRect(676, 626 - 150 * plant, 5, 150 * plant);
      const open = ease((t - 7) / 1);
      const wave = (i) => Math.sin(t * 2 + i * 0.8) * 3 * open;
      if (open > 0) shape(g, '#ff6a3d', [[681, 480], ...[1, 2, 3, 4].map((i) => [681 + 25 * i * open, 480 + wave(i)]), ...[4, 3, 2, 1].map((i) => [681 + 25 * i * open, 542 + wave(i)]), [681, 542]]);
    }
  },
};

/** Renders one scene to a silent MP4 and returns it as base64. */
window.renderScene = async (name, frames) => {
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality } = await import('/node_modules/mediabunny/dist/bundles/mediabunny.mjs');
  const canvas = new OffscreenCanvas(W, H);
  const g = canvas.getContext('2d', { alpha: false });
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: 'avc', quality: new Quality({ bitrate: 2_200_000 }), keyFrameInterval: 1 });
  output.addVideoTrack(source, { frameRate: 30 });
  await output.start();
  for (let i = 0; i < frames; i++) {
    scenes[name](g, i / 30);
    await source.add(i / 30, 1 / 30);
  }
  await output.finalize();
  return new Uint8Array(output.target.buffer).toBase64();
};
