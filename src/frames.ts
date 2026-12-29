/** Shared by the shop preview and PNG export. Keep the text and race chart clear. */
export function drawFrame(ctx: CanvasRenderingContext2D, w: number, h: number, id?: string) {
  if (id !== 'tower-midnight' && id !== 'tower-firefly') return;
  const night = id === 'tower-midnight';
  const unit = Math.min(w, h) / 1080;
  ctx.save();
  ctx.scale(unit, unit);
  const width = w / unit, height = h / unit;
  const rim = ctx.createLinearGradient(0, 0, width, height);
  rim.addColorStop(0, night ? '#82efff' : '#abff94');
  rim.addColorStop(0.48, night ? '#b896ff' : '#44dabe');
  rim.addColorStop(1, night ? '#ffde85' : '#fff48b');
  ctx.strokeStyle = rim;
  ctx.lineWidth = 8;
  ctx.strokeRect(9, 9, width - 18, height - 18);
  ctx.lineWidth = 2;
  ctx.strokeRect(21, 21, width - 42, height - 42);
  for (const side of [0, 1]) {
    ctx.save();
    if (side) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    if (night) {
      for (let i = 0; i < 8; i++) {
        const x = 13 + i * 22, y = height - 13 - [99, 68, 47, 35, 29, 19, 23, 13][i];
        ctx.fillStyle = i % 2 ? '#213665' : '#281c56';
        ctx.fillRect(x, y, 22, height - 13 - y);
        ctx.fillStyle = '#ffe799';
        for (let j = 0; y + j * 13 < height - 26; j++) {
          ctx.fillRect(x + 4 + ((i + j) % 2) * 9, y + 6 + j * 13, 5, 6);
        }
      }
    }
    ctx.fillStyle = night ? '#e4f5ff' : '#fff79c';
    ctx.shadowColor = night ? '#88deff' : '#fdff38';
    ctx.shadowBlur = 15 * unit;
    for (let i = 0; i < (night ? 7 : 19); i++) {
      const x = 18 + (i * 13 + 5 * side) % 23;
      const y = 42 + (height - 120) * ((i * 41 + side * 7) % 97) / 97;
      const radius = 4 + (i % 3) * 2;
      ctx.beginPath();
      if (night) {
        for (let j = 0; j < 8; j++) {
          const angle = j * Math.PI / 4;
          const r = radius * (j % 2 ? 0.5 : 1.9);
          ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
        }
      } else ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}
