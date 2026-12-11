import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";

// Android packaging automatically gunzips `*.gz` assets and strips the `.gz`
// suffix, so an APK cannot serve `*.traineddata.gz`. Keep raw `.traineddata`
// files so web and Android load the same paths.
test("OCR language data is shipped uncompressed", () => {
  const dir = "public/tesseract/lang-data";
  const files = readdirSync(dir);
  assert.ok(!files.some((name) => name.endsWith(".gz")), "no .gz OCR language files");
  for (const name of ["ind.traineddata", "eng.traineddata"]) {
    const size = statSync(`${dir}/${name}`).size;
    assert.ok(size > 512 * 1024, `${name} looks valid (${size} bytes)`);
  }
});

test("OCR worker is configured for uncompressed language data", () => {
  const src = readFileSync("src/lib/receiptOcr.js", "utf8");
  assert.match(src, /gzip:\s*false/);
  assert.doesNotMatch(src, /gzip:\s*true/);
});
