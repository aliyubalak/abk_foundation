import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
mkdirSync("dist", { recursive: true });
const opts = {
  bundle: true,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "eof",
};
await build({
  ...opts,
  entryPoints: ["app/browser.tsx"],
  outfile: "dist/browser.js",
  platform: "browser",
  minify: true,
  target: "es2020",
  external: ["/fonts/*", "/abk.webp"],
});
await build({
  ...opts,
  entryPoints: ["server/main.tsx"],
  outfile: "dist/server.cjs",
  format: "cjs",
  platform: "node",
  target: "node24",
  minify: true,
});
const licenses = ["react", "react-dom", "scheduler", "lucide-react", "zod"].map(
  (p) => p + "\n" + readFileSync("node_modules/" + p + "/LICENSE", "utf8"),
);
writeFileSync("dist/THIRD-PARTY.txt", licenses.join("\n\n"));
