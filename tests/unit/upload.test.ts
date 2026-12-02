import assert from "node:assert/strict";
import { test } from "node:test";
import { missingParts, partRange, sha256OfFile } from "../../src/client/upload.ts";

const PART = 16 * 1024 * 1024;

test("part ranges cover a 500 MB file with uniform parts and a short last part", () => {
  const s = { byteSize: 500_000_000, partSize: PART, partCount: 30 };
  assert.deepEqual(partRange(s, 1), [0, PART]);
  assert.deepEqual(partRange(s, 30), [29 * PART, 500_000_000]);
  let covered = 0;
  for (let n = 1; n <= 30; n++) covered += partRange(s, n)[1] - partRange(s, n)[0];
  assert.equal(covered, 500_000_000);
});

test("resume sends only the parts the service has not accepted", () => {
  assert.deepEqual(missingParts(5, [1, 2, 4]), [3, 5]);
  assert.deepEqual(missingParts(3, []), [1, 2, 3]);
  assert.deepEqual(missingParts(2, [1, 2]), []);
});

test("incremental SHA-256 over slices matches the known digest", async () => {
  const blob = new Blob([new Uint8Array(20 * 1024 * 1024).fill(97)]);
  const { createHash } = await import("node:crypto");
  const expected = createHash("sha256").update(Buffer.alloc(20 * 1024 * 1024, 97)).digest("hex");
  let last = 0;
  assert.equal(await sha256OfFile(blob, (d) => (last = d)), expected);
  assert.equal(last, blob.size);
});
