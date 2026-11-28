/**
 * Sizes the upload pipeline writes. Run: npm run check:photo-sizes   (pure: no DB, no storage, nothing is uploaded)
 * check:photo-pipeline covers the same pipeline against a development storage bucket, and is skipped without one.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { FULL_WIDTH, THUMB_WIDTH, processImage } from "../src/lib/photos/process";

const picture = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: "#8B1538" } }).jpeg().toBuffer();
const size = async (buf: Buffer) => { const m = await sharp(buf).metadata(); return [m.format, m.width, m.height]; };

test("cover thumbnails are 800px on the long side, in both orientations", async () => {
  assert.equal(THUMB_WIDTH, 800);
  for (const [w, h, thumb, main] of [
    [4000, 3000, [800, 600], [1920, 1440]],
    [3000, 4000, [600, 800], [1440, 1920]],
    [1200, 800, [800, 533], [1200, 800]],
  ] as const) {
    const out = await processImage(await picture(w, h));
    assert.deepEqual(await size(out.thumb), ["webp", ...thumb], `${w}x${h} thumbnail`);
    assert.deepEqual(await size(out.main), ["webp", ...main], `${w}x${h} image`);
    assert.ok(Math.max(out.width, out.height) <= FULL_WIDTH);
  }
});

test("a small photo is never enlarged", async () => {
  const out = await processImage(await picture(500, 300));
  assert.deepEqual(await size(out.thumb), ["webp", 500, 300]);
  assert.deepEqual(await size(out.main), ["webp", 500, 300]);
});
