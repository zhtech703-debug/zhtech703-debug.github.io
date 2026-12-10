export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function createMeniscusDisplacementDataUrl({
  width,
  height,
  radius,
  bezelWidth,
}) {
  if (typeof document === "undefined") return "";

  const w = Math.max(36, Math.round(width));
  const h = Math.max(36, Math.round(height));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const img = ctx.createImageData(w, h);
  const data = img.data;
  const r = Math.min(radius, w / 2, h / 2);
  const bx = w / 2 - r;
  const by = h / 2 - r;
  const bezel = Math.max(3, bezelWidth);

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const px = x + 0.5 - w / 2;
      const py = y + 0.5 - h / 2;
      const qx = Math.abs(px) - bx;
      const qy = Math.abs(py) - by;
      const outX = Math.max(qx, 0);
      const outY = Math.max(qy, 0);
      const sdf = Math.hypot(outX, outY) + Math.min(Math.max(qx, qy), 0) - r;

      const idx = (y * w + x) * 4;
      if (sdf >= 0 || sdf <= -bezel) {
        data[idx] = 128;
        data[idx + 1] = 128;
        data[idx + 2] = 128;
        data[idx + 3] = 255;
        continue;
      }

      const t = clamp(-sdf / bezel, 0, 1);
      const magnitude = Math.pow(Math.cos((t * Math.PI) / 2), 1.3);

      let nx = 0;
      let ny = 0;
      if (outX > 0 || outY > 0) {
        const len = Math.hypot(outX, outY) || 1;
        nx = (outX / len) * Math.sign(px);
        ny = (outY / len) * Math.sign(py);
      } else if (qx > qy) {
        nx = Math.sign(px);
      } else {
        ny = Math.sign(py);
      }

      data[idx] = Math.round(clamp(128 + nx * magnitude * 127, 0, 255));
      data[idx + 1] = Math.round(clamp(128 + ny * magnitude * 127, 0, 255));
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}
