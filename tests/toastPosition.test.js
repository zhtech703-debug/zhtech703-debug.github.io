import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");

test("animasi toast tidak menggeser toast setengah lebarnya ke kiri layar", () => {
  const keyframes = css.match(/@keyframes toast-in \{[^}]+\}[^}]+\}/)?.[0] ?? "";
  assert.ok(keyframes.length > 0, "keyframes toast-in harus ada");
  assert.equal(
    keyframes.includes("-50%"),
    false,
    "translate3d(-50%, ...) membuat toast terpotong tepi layar karena toast diposisikan flex-center, bukan left-50%",
  );
});
