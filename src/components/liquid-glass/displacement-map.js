function clamp(val, min, max) {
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
  const bezel = Math.max(2, bezelWidth);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2;
      const py = y + 0.5 - h / 2;

      const qx = Math.abs(px) - bx;
      const qy = Math.abs(py) - by;
      const outX = Math.max(qx, 0);
      const outY = Math.max(qy, 0);
      const outsideDist = Math.hypot(outX, outY);
      const insideDist = Math.min(Math.max(qx, qy), 0);
      const sdf = outsideDist + insideDist - r;

      const idx = (y * w + x) * 4;

      if (sdf >= 0 || sdf <= -bezel) {
        data[idx] = 128;
        data[idx + 1] = 128;
        data[idx + 2] = 128;
        data[idx + 3] = 255;
        continue;
      }

      const t = clamp(-sdf / bezel, 0, 1);
      const magnitude = Math.pow(Math.cos((t * Math.PI) / 2), 1.35);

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

export function createConvexLoupeDisplacementDataUrl({
  width,
  height,
  bezelWidth,
}) {
  if (typeof document === "undefined") return "";

  const w = Math.max(48, Math.round(width));
  const h = Math.max(32, Math.round(height));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const img = ctx.createImageData(w, h);
  const data = img.data;
  const r = h / 2;
  const bx = Math.max(0, w / 2 - r);
  const bezel = clamp(bezelWidth, 6, r * 0.92);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2;
      const py = y + 0.5 - h / 2;

      const qx = Math.abs(px) - bx;
      const qy = Math.abs(py);
      const outX = Math.max(qx, 0);
      const dist = Math.hypot(outX, qy) - r;

      const idx = (y * w + x) * 4;
      if (dist >= 0) {
        data[idx] = 128;
        data[idx + 1] = 128;
        data[idx + 2] = 128;
        data[idx + 3] = 255;
        continue;
      }

      let nx = 0;
      let ny = 0;
      if (outX > 0) {
        const len = Math.hypot(outX, qy) || 1;
        nx = (outX / len) * Math.sign(px);
        ny = (qy / len) * Math.sign(py);
      } else {
        ny = Math.sign(py);
      }

      const depth = -dist;
      const rimFactor =
        depth < bezel ? Math.pow(Math.cos(((depth / bezel) * Math.PI) / 2), 1.2) : 0;
      const domeFactor = 0.14 * (1 - clamp(depth / r, 0, 1));
      const magnitude = clamp(rimFactor + domeFactor, 0, 1);

      data[idx] = Math.round(clamp(128 + nx * magnitude * 127, 0, 255));
      data[idx + 1] = Math.round(clamp(128 + ny * magnitude * 127, 0, 255));
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}
