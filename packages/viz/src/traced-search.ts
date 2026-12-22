/**
 * Traced word search — instrumented versions of the core algorithms
 * for step-through visualization.
 *
 * These are simplified copies of the core search functions with trace
 * events emitted at each step. The core package stays clean; this file
 * exists only in the viz package.
 *
 * Each function returns a list of TraceEvents that the UI replays.
 */

import type { Connections, Dictionary, Grid } from "@word-finder/core";
import { dictToTrie, TRIE_SELF, type Trie } from "@word-finder/core";
import type { TraceEvent } from "./trace-site.js";

// ============================================================================
// Binary search prefix range (same as core, but exported for tracing)
// ============================================================================

function findPrefixRange(
	dict: Dictionary,
	prefix: string,
	min: number,
	max: number,
): [number, number] | null {
	let lo = min;
	let hi = max;
	let found = -1;

	while (lo <= hi) {
		const mid = Math.floor((lo + hi) / 2);
		const word = dict[mid].slice(0, prefix.length);
		if (word === prefix) {
			found = mid;
			break;
		} else if (word < prefix) {
			lo = mid + 1;
		} else {
			hi = mid - 1;
		}
	}

	if (found === -1) return null;

	let leftLo = lo;
	let leftHi = found;
	while (leftLo < leftHi) {
		const mid = Math.floor((leftLo + leftHi) / 2);
		if (dict[mid].slice(0, prefix.length) === prefix) {
			leftHi = mid;
		} else {
			leftLo = mid + 1;
		}
	}
	const newMin = leftLo;

	let rightLo = found;
	let rightHi = hi;
	while (rightLo < rightHi) {
		const mid = Math.floor((rightLo + rightHi + 1) / 2);
		if (dict[mid].slice(0, prefix.length) === prefix) {
			rightLo = mid;
		} else {
			rightHi = mid - 1;
		}
	}

	return [newMin, rightLo];
}

// ============================================================================
// Traced recursive binary search
// ============================================================================

export function tracedRecursiveBinary(
	connections: Connections,
	grid: Grid,
	dict: Dictionary,
): TraceEvent[] {
	const events: TraceEvent[] = [];
	let seq = 0;

	function emit(
		action: TraceEvent["action"],
		data: Partial<TraceEvent> & { tile: number; path: number[]; prefix: string },
	): void {
		events.push({
			seq: seq++,
			action,
			tile: data.tile,
			path: data.path,
			prefix: data.prefix,
			dictRange: data.dictRange,
			trieDepth: data.trieDepth,
			word: data.word,
			detail: data.detail,
			site: { file: "word-find.ts", line: 0 },
		});
	}

	function search(
		dictMin: number,
		dictMax: number,
		currentPath: number[],
		next: number[],
		seen: number,
	): void {
		for (const connection of next) {
			const mask = 1 << connection;
			if ((seen & mask) !== 0) continue;

			currentPath.push(connection);
			const prefix = currentPath.map((i) => grid[i]).join("");

			emit("explore", {
				tile: connection,
				path: [...currentPath],
				prefix,
				dictRange: [dictMin, dictMax],
			});

			const range = findPrefixRange(dict, prefix, dictMin, dictMax);
			if (range === null) {
				emit("dead-end", {
					tile: connection,
					path: [...currentPath],
					prefix,
					detail: `No words start with "${prefix}"`,
				});
				currentPath.pop();
				continue;
			}

			const [newMin, newMax] = range;

			if (dict[newMin] === prefix) {
				emit("found-word", {
					tile: connection,
					path: [...currentPath],
					prefix,
					word: prefix,
					dictRange: [newMin, newMax],
				});
			}

			search(newMin, newMax, currentPath, connections[connection], seen | mask);

			emit("backtrack", {
				tile: connection,
				path: [...currentPath.slice(0, -1)],
				prefix: currentPath.slice(0, -1).map((i) => grid[i]).join(""),
			});
			currentPath.pop();
		}
	}

	const allTiles = grid.split("").map((_, i) => i);
	search(0, dict.length - 1, [], allTiles, 0);
	return events;
}

// ============================================================================
// Traced iterative binary search
// ============================================================================

interface BinaryState {
	path: number;
	prefix: string;
	dictMin: number;
	dictMax: number;
	nextIndex: number;
	nextConnections: number[];
}

export function tracedIterativeBinary(
	connections: Connections,
	grid: Grid,
	dict: Dictionary,
): TraceEvent[] {
	const events: TraceEvent[] = [];
	let seq = 0;

	function emit(
		action: TraceEvent["action"],
		data: Partial<TraceEvent> & { tile: number; path: number[]; prefix: string },
	): void {
		events.push({
			seq: seq++,
			action,
			tile: data.tile,
			path: data.path,
			prefix: data.prefix,
			dictRange: data.dictRange,
			trieDepth: data.trieDepth,
			word: data.word,
			detail: data.detail,
			site: { file: "word-find.ts", line: 0 },
		});
	}

	const initialConnections = grid.split("").map((_, i) => i);
	const stack: BinaryState[] = [
		{
			path: -1,
			prefix: "",
			dictMin: 0,
			dictMax: dict.length - 1,
			nextIndex: 0,
			nextConnections: initialConnections,
		},
	];
	let seen = 0;

	while (stack.length > 0) {
		const state = stack[stack.length - 1];

		if (state.nextIndex >= state.nextConnections.length) {
			if (state.path !== -1) {
				emit("backtrack", {
					tile: state.path,
					path: stack.slice(0, -1).map((s) => s.path).filter((p) => p !== -1),
					prefix: state.prefix.slice(0, -1),
				});
				seen &= ~(1 << state.path);
			}
			stack.pop();
			continue;
		}

		const connection = state.nextConnections[state.nextIndex];
		state.nextIndex++;

		const mask = 1 << connection;
		if ((seen & mask) !== 0) continue;

		const prefix = state.prefix + grid[connection];
		const currentPath = [...stack.map((s) => s.path).filter((p) => p !== -1), connection];

		emit("explore", {
			tile: connection,
			path: currentPath,
			prefix,
			dictRange: [state.dictMin, state.dictMax],
		});

		const range = findPrefixRange(dict, prefix, state.dictMin, state.dictMax);
		if (range === null) {
			emit("dead-end", {
				tile: connection,
				path: currentPath,
				prefix,
				detail: `No words start with "${prefix}"`,
			});
			continue;
		}

		const [newMin, newMax] = range;

		if (dict[newMin] === prefix) {
			emit("found-word", {
				tile: connection,
				path: currentPath,
				prefix,
				word: prefix,
				dictRange: [newMin, newMax],
			});
		}

		seen |= mask;
		stack.push({
			path: connection,
			prefix,
			dictMin: newMin,
			dictMax: newMax,
			nextIndex: 0,
			nextConnections: connections[connection],
		});
	}

	return events;
}

// ============================================================================
// Traced recursive trie search
// ============================================================================

const TRIE_A = "a".charCodeAt(0);
const TRIE_Z = "z".charCodeAt(0);

export function tracedRecursiveTrie(
	connections: Connections,
	grid: Grid,
	dict: Dictionary,
): TraceEvent[] {
	const events: TraceEvent[] = [];
	let seq = 0;
	const trie = dictToTrie(dict);

	function emit(
		action: TraceEvent["action"],
		data: Partial<TraceEvent> & { tile: number; path: number[]; prefix: string },
	): void {
		events.push({
			seq: seq++,
			action,
			tile: data.tile,
			path: data.path,
			prefix: data.prefix,
			dictRange: data.dictRange,
			trieDepth: data.trieDepth,
			word: data.word,
			detail: data.detail,
			site: { file: "word-find.ts", line: 0 },
		});
	}

	function search(
		trieNode: Trie,
		currentPath: number[],
		next: number[],
		seen: number,
	): void {
		for (const connection of next) {
			const mask = 1 << connection;
			if ((seen & mask) !== 0) continue;

			const c = grid[connection].charCodeAt(0);
			const nextNode =
				c >= TRIE_A && c <= TRIE_Z ? trieNode[c - TRIE_A] : null;

			if (!nextNode) {
				emit("dead-end", {
					tile: connection,
					path: [...currentPath, connection],
					prefix: currentPath.map((i) => grid[i]).join("") + grid[connection],
					detail: "No trie node for this letter",
				});
				continue;
			}

			currentPath.push(connection);
			const prefix = currentPath.map((i) => grid[i]).join("");

			emit("explore", {
				tile: connection,
				path: [...currentPath],
				prefix,
				trieDepth: currentPath.length,
			});

			if (nextNode[TRIE_SELF]) {
				emit("found-word", {
					tile: connection,
					path: [...currentPath],
					prefix,
					word: prefix,
					trieDepth: currentPath.length,
				});
			}

			search(nextNode, currentPath, connections[connection], seen | mask);

			emit("backtrack", {
				tile: connection,
				path: [...currentPath.slice(0, -1)],
				prefix: currentPath.slice(0, -1).map((i) => grid[i]).join(""),
				trieDepth: currentPath.length - 1,
			});
			currentPath.pop();
		}
	}

	const allTiles = grid.split("").map((_, i) => i);
	search(trie, [], allTiles, 0);
	return events;
}

// ============================================================================
// Traced iterative trie search
// ============================================================================

interface TrieState {
	path: number;
	trieNode: Trie;
	nextIndex: number;
	nextConnections: number[];
}

export function tracedIterativeTrie(
	connections: Connections,
	grid: Grid,
	dict: Dictionary,
): TraceEvent[] {
	const events: TraceEvent[] = [];
	let seq = 0;
	const trie = dictToTrie(dict);

	function emit(
		action: TraceEvent["action"],
		data: Partial<TraceEvent> & { tile: number; path: number[]; prefix: string },
	): void {
		events.push({
			seq: seq++,
			action,
			tile: data.tile,
			path: data.path,
			prefix: data.prefix,
			dictRange: data.dictRange,
			trieDepth: data.trieDepth,
			word: data.word,
			detail: data.detail,
			site: { file: "word-find.ts", line: 0 },
		});
	}

	const initialConnections = grid.split("").map((_, i) => i);
	const stack: TrieState[] = [
		{
			path: -1,
			trieNode: trie,
			nextIndex: 0,
			nextConnections: initialConnections,
		},
	];
	let seen = 0;

	while (stack.length > 0) {
		const state = stack[stack.length - 1];

		if (state.nextIndex >= state.nextConnections.length) {
			if (state.path !== -1) {
				const path = stack.slice(0, -1).map((s) => s.path).filter((p) => p !== -1);
				emit("backtrack", {
					tile: state.path,
					path,
					prefix: path.map((i) => grid[i]).join(""),
					trieDepth: path.length,
				});
				seen &= ~(1 << state.path);
			}
			stack.pop();
			continue;
		}

		const connection = state.nextConnections[state.nextIndex];
		state.nextIndex++;

		const mask = 1 << connection;
		if ((seen & mask) !== 0) continue;

		const c = grid[connection].charCodeAt(0);
		const nextNode =
			c >= TRIE_A && c <= TRIE_Z ? state.trieNode[c - TRIE_A] : null;

		const path = [...stack.map((s) => s.path).filter((p) => p !== -1), connection];
		const prefix = path.map((i) => grid[i]).join("");

		if (!nextNode) {
			emit("dead-end", {
				tile: connection,
				path,
				prefix,
				detail: "No trie node for this letter",
			});
			continue;
		}

		emit("explore", {
			tile: connection,
			path,
			prefix,
			trieDepth: path.length,
		});

		if (nextNode[TRIE_SELF]) {
			emit("found-word", {
				tile: connection,
				path,
				prefix,
				word: prefix,
				trieDepth: path.length,
			});
		}

		seen |= mask;
		stack.push({
			path: connection,
			trieNode: nextNode,
			nextIndex: 0,
			nextConnections: connections[connection],
		});
	}

	return events;
}

// ============================================================================
// Public API
// ============================================================================

export type TracedVariant =
	| "recursive-binary"
	| "iterative-binary"
	| "recursive-trie"
	| "iterative-trie";

export function traceSearch(
	variant: TracedVariant,
	connections: Connections,
	grid: Grid,
	dict: Dictionary,
): TraceEvent[] {
	switch (variant) {
		case "recursive-binary":
			return tracedRecursiveBinary(connections, grid, dict);
		case "iterative-binary":
			return tracedIterativeBinary(connections, grid, dict);
		case "recursive-trie":
			return tracedRecursiveTrie(connections, grid, dict);
		case "iterative-trie":
			return tracedIterativeTrie(connections, grid, dict);
	}
}
