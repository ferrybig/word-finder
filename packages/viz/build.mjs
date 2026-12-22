// Bundles src/element.tsx into dist/word-finder-viz.js, a single ES module
// that registers the <word-finder-viz> element and carries its own CSS.
//
//   node build.mjs dev     serve index.html with live reload on :5174 (writes dist-dev/)
//   node build.mjs build   minified bundle for embedding (writes dist/)
import * as esbuild from "esbuild";

const mode = process.argv[2] ?? "build";
const dev = mode === "dev";

/** @type {import("esbuild").BuildOptions} */
const options = {
	entryPoints: { "word-finder-viz": "src/element.tsx" },
	bundle: true,
	format: "esm",
	target: "es2022",
	outdir: dev ? "dist-dev" : "dist",
	jsx: "automatic",
	jsxImportSource: "preact",
	loader: { ".css": "text" },
	minify: !dev,
	sourcemap: dev,
	legalComments: "none",
	logLevel: "info",
	// Resolve @word-finder/core from the workspace
	alias: {
		"@word-finder/core": "../core/dist/index.js",
	},
};

if (dev) {
	const context = await esbuild.context(options);
	await context.watch();
	const { hosts, port } = await context.serve({ servedir: ".", port: 5174 });
	console.log(`Serving http://${hosts[0]}:${port}/`);
} else {
	await esbuild.build(options);
}
