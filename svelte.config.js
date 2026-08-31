import adapter from "@sveltejs/adapter-vercel";
import { normalizeBasePath } from "./src/lib/utils/deployment.js";

const base = normalizeBasePath(process.env.BASE_PATH);

/** @type {import("@sveltejs/kit").Config} */
const config = {
  kit: {
    adapter: adapter({ runtime: "nodejs22.x" }),
    paths: { base }
  }
};

export default config;
