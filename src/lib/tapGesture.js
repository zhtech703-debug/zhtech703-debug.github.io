/**
 * Bedakan ketukan (tap) dari geseran pada carousel kartu: tap yang
 * singkat dan hampir tanpa pergeseran membuka pengaturan kartu,
 * geseran tetap untuk mengganti kartu.
 */
export function isTapGesture({ offset = 0, elapsedMs = 0 } = {}) {
  return Math.abs(Number(offset) || 0) <= 10 && Number(elapsedMs) <= 400;
}
