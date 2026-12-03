// @vitest-environment node
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { prepareCpanel } from "../../scripts/prepare-cpanel";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
  roots.length = 0;
});

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "cobba-cpanel-"));
  roots.push(root);
  await mkdir(join(root, "dist/client/assets"), { recursive: true });
  await mkdir(join(root, "dist/server"));
  await mkdir(join(root, "hosting"));
  await writeFile(join(root, "dist/client/index.html"), '<html><script src="/assets/app.js"></script></html>');
  await writeFile(join(root, "dist/client/assets/app.js"), "console.log('app')");
  await writeFile(join(root, "dist/server/server.js"), "private server");
  await writeFile(join(root, ".env"), "PRIVATE=never-upload");
  await writeFile(join(root, "hosting/cpanel.htaccess"), "DirectoryIndex index.html\n");
  return root;
}

describe("cPanel packaging", () => {
  it("packages only public client output and the Apache configuration", async () => {
    const root = await fixture();
    const output = await prepareCpanel(root);
    expect((await readdir(output)).sort()).toEqual([".htaccess", "assets", "index.html"]);
    expect(await readFile(join(output, "assets/app.js"), "utf8")).toBe("console.log('app')");
  });

  it("refuses hidden credentials in client output", async () => {
    const root = await fixture();
    await writeFile(join(root, "dist/client/.env"), "PRIVATE=never-upload");
    await expect(prepareCpanel(root)).rejects.toThrow("Unexpected non-public file");
  });

  it("refuses source maps that could expose source content", async () => {
    const root = await fixture();
    await writeFile(join(root, "dist/client/assets/app.js.map"), "{}");
    await expect(prepareCpanel(root)).rejects.toThrow("Unexpected non-public file");
  });

  it("fails rather than packaging an absent SPA shell", async () => {
    const root = await fixture();
    await rm(join(root, "dist/client/index.html"));
    await expect(prepareCpanel(root)).rejects.toThrow();
  });
});