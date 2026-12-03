import { cp, mkdir, readFile, readdir, rm, stat } from "node:fs/promises";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";

// Packaging runs on the developer's computer, never in the app or Worker.
export async function prepareCpanel(root: string) {
  const source = resolve(root, "dist/client");
  const destination = resolve(root, "dist/cpanel");
  const html = await readFile(join(source, "index.html"), "utf8");
  if (!html.includes("<script")) throw new Error("Missing app scripts in the SPA shell. Run the cPanel build first.");

  async function inspect(directory: string): Promise<void> {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) throw new Error(`Refusing to package a symlink: ${entry.name}`);
      if (entry.name.startsWith(".") || /^(server|node_modules|src)$/i.test(entry.name) || /\.(map|ts|tsx)$/i.test(entry.name)) {
        throw new Error(`Unexpected non-public file in client output: ${entry.name}`);
      }
      if (entry.isDirectory()) await inspect(join(directory, entry.name));
    }
  }
  await inspect(source);
  // Validate everything before replacing an earlier upload folder.
  const apacheConfig = await readFile(resolve(root, "hosting/cpanel.htaccess"), "utf8");
  await rm(destination, { recursive: true, force: true });
  await mkdir(destination, { recursive: true });
  await cp(source, destination, { recursive: true });
  const { writeFile } = await import("node:fs/promises");
  await writeFile(join(destination, ".htaccess"), apacheConfig);
  const index = await stat(join(destination, "index.html"));
  if (index.size === 0) throw new Error("Empty upload index.html");
  return destination;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const folder = await prepareCpanel(process.cwd());
  console.log(`cPanel upload folder ready: ${folder}`);
}