import { rmSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";

const projectDirectory = resolve(import.meta.dirname, "..");
const vercelDirectory = resolve(projectDirectory, ".vercel");
const outputDirectory = resolve(vercelDirectory, "output");

if (dirname(outputDirectory) !== vercelDirectory || basename(outputDirectory) !== "output") {
  throw new Error("Target build tidak aman untuk dibersihkan.");
}

rmSync(outputDirectory, { recursive: true, force: true });
