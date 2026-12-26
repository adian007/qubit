import { build } from "esbuild";
const base = {
  minify: true,
  bundle: true,
  loader: { ".ttf": "file", ".woff2": "file", ".woff": "file" },
  assetNames: "[name]",
  external: ["/inter.woff2"],
};
await build({
  ...base,
  entryPoints: ["src/main.jsx"],
  jsx: "automatic",
  outfile: "public/workspace.js",
  format: "esm",
  external: [...base.external, "/monaco.js"],
});
await build({
  ...base,
  entryPoints: ["src/monaco.js"],
  outfile: "public/monaco.js",
  format: "esm",
});
await build({
  ...base,
  entryPoints: ["node_modules/monaco-editor/esm/vs/editor/editor.worker.js"],
  outfile: "public/editor-worker.js",
});
