/**
 * Tumpukan handler tombol kembali (gestur kembali Android / tombol Back).
 *
 * Sheet yang sedang terbuka mendaftarkan handler penutupnya; tombol
 * kembali menjalankan handler yang paling terakhir didaftarkan (sheet
 * teratas). Jika tumpukan kosong, App yang memutuskan: mundur ke tab
 * sebelumnya, atau keluar aplikasi di Beranda.
 */

const handlers = [];

export function registerBackHandler(handler) {
  handlers.push(handler);
  return function unregisterBackHandler() {
    const index = handlers.indexOf(handler);
    if (index >= 0) handlers.splice(index, 1);
  };
}

export function consumeBackHandler() {
  const handler = handlers.pop();
  if (!handler) return false;
  handler();
  return true;
}

export function hasBackHandler() {
  return handlers.length > 0;
}

export function clearBackHandlers() {
  handlers.length = 0;
}
