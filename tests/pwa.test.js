import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("service worker uses a versioned cache and network-first navigation", async () => {
  const source = await readFile(path.join(root, "service-worker.js"), "utf8");
  assert.match(source, /crossy-sprint-v\d+/);
  assert.match(source, /event\.request\.mode === "navigate"/);
  assert.match(source, /caches\.match\("\.\/"\)/);
});

test("every precached file exists and uses a relative URL", async () => {
  const source = await readFile(path.join(root, "service-worker.js"), "utf8");
  const arraySource = source.match(/const CORE_FILES = \[([\s\S]*?)\];/)?.[1];
  assert.ok(arraySource);
  const urls = [...arraySource.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  assert.ok(urls.length > 10);
  for (const url of urls) {
    assert.ok(url.startsWith("./"), `${url} must be relative`);
    const relativePath = url.slice(2).split("?")[0];
    if (relativePath) await access(path.join(root, relativePath));
  }
});

test("manifest icons exist and remain repository-subpath safe", async () => {
  const manifest = JSON.parse(
    await readFile(path.join(root, "manifest.webmanifest"), "utf8"),
  );
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  for (const icon of manifest.icons) {
    assert.ok(icon.src.startsWith("./"));
    await access(path.join(root, icon.src.slice(2)));
  }
});
