/**
 * Benchmark: compare all 4 word-search algorithm variants.
 *
 * Run with: node benchmarks/compare-variants.mjs
 */

import {
	buildConnections,
	findWords,
	dictToTrie,
	makeRandomGrid,
} from "../packages/core/dist/index.js";

const GRID_SIZE = 4;
const TILE_COUNT = GRID_SIZE * GRID_SIZE;
const RUNS = 5;

function makeTestDictionary(size) {
	const words = new Set();
	const letters = "abcdefghijklmnopqrstuvwxyz";
	const common = [
		"at", "be", "by", "do", "go", "he", "if", "in", "is", "it",
		"no", "of", "on", "or", "so", "to", "up", "us", "we", "an",
		"as", "cat", "dog", "rat", "bat", "car", "bar", "far", "jar",
		"map", "nap", "tap", "top", "pot", "dot", "cot", "hat", "mat",
		"sat", "fat", "net", "pet", "set", "bet", "let", "get",
	];
	for (const w of common) words.add(w);

	while (words.size < size) {
		const len = 2 + Math.floor(Math.random() * 5);
		let word = "";
		for (let i = 0; i < len; i++) {
			word += letters[Math.floor(Math.random() * letters.length)];
		}
		words.add(word);
	}

	return Array.from(words).sort();
}

function benchmark(name, fn, runs = RUNS) {
	const times = [];
	for (let i = 0; i < runs; i++) {
		const start = performance.now();
		fn();
		times.push(performance.now() - start);
	}
	return {
		name,
		avgMs: times.reduce((a, b) => a + b, 0) / times.length,
		minMs: Math.min(...times),
		maxMs: Math.max(...times),
	};
}

async function main() {
	console.log("=== Word Search Algorithm Benchmark ===\n");

	const connections = buildConnections(GRID_SIZE);
	const dict = makeTestDictionary(50_000);
	console.log(`Dictionary size: ${dict.length} words`);

	const grids = Array.from({ length: 3 }, () => makeRandomGrid(TILE_COUNT));

	const variants = [
		"recursive-binary",
		"iterative-binary",
		"recursive-trie",
		"iterative-trie",
	];

	console.log(`\nRunning ${RUNS} iterations per variant on ${grids.length} grids...\n`);

	console.log("Pre-building trie...");
	const trieStart = performance.now();
	dictToTrie(dict);
	const trieBuildMs = performance.now() - trieStart;
	console.log(`Trie build time: ${trieBuildMs.toFixed(1)}ms\n`);

	const results = {};

	for (const variant of variants) {
		const result = benchmark(variant, () => {
			for (const grid of grids) {
				findWords(connections, grid, dict, variant);
			}
		});
		results[variant] = result;
	}

	// Verify all variants produce the same results
	console.log("=== Verifying all variants agree ===\n");
	const testGrid = grids[0];
	const reference = findWords(connections, testGrid, dict, "recursive-binary")
		.map((w) => w.word)
		.sort()
		.join(",");
	for (const variant of variants) {
		const words = findWords(connections, testGrid, dict, variant)
			.map((w) => w.word)
			.sort()
			.join(",");
		const match = words === reference ? "✓" : "✗ MISMATCH";
		console.log(`  ${variant.padEnd(22)} ${match} (${words.split(",").length} words)`);
	}

	console.log("\n=== Results (average across all grids) ===\n");
	console.log(
		"Variant".padEnd(22) +
			"Avg (ms)".padStart(10) +
			"Min (ms)".padStart(10) +
			"Max (ms)".padStart(10) +
			"vs fastest".padStart(12),
	);
	console.log("-".repeat(54));

	const fastest = Math.min(...Object.values(results).map((r) => r.avgMs));

	for (const [variant, r] of Object.entries(results)) {
		const ratio = r.avgMs / fastest;
		console.log(
			variant.padEnd(22) +
				r.avgMs.toFixed(2).padStart(10) +
				r.minMs.toFixed(2).padStart(10) +
				r.maxMs.toFixed(2).padStart(10) +
				`${ratio.toFixed(2)}x`.padStart(12),
		);
	}

	console.log(`\nTrie build time (amortized over many searches): ${trieBuildMs.toFixed(1)}ms`);
}

main().catch(console.error);
