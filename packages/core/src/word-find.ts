/**
 * Word search algorithms for grid-based word games (Boggle/Squares style).
 *
 * Four variants are provided, each with different trade-offs:
 *
 * | Variant              | Prefix lookup      | Build time | Search speed |
 * |----------------------|--------------------|-----------|-------------|
 * | recursive-binary     | Binary search      | None      | Fast        |
 * | iterative-binary     | Binary search      | None      | Fast        |
 * | recursive-trie       | Trie traversal     | ~1s       | Very fast   |
 * | iterative-trie       | Trie traversal     | ~1s       | Very fast   |
 *
 * The binary search variants narrow a [min, max] range in the sorted
 * dictionary as the prefix grows. The trie variants walk a prefix tree.
 */

import type { Connections, Dictionary, FoundWord, Grid } from "./types.js";
import { dictToTrie, TRIE_SELF, type Trie } from "./trie.js";

// ============================================================================
// Binary search helpers
// ============================================================================

/**
 * Find the narrowest [min, max] range in a sorted dictionary where all
 * words start with the given prefix. Uses binary search.
 *
 * @returns [min, max] inclusive range, or null if no words match
 */
function findPrefixRange(
	dict: Dictionary,
	prefix: string,
	min: number,
	max: number,
): [number, number] | null {
	let lo = min;
	let hi = max;
	let found = -1;

	// Phase 1: find any match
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

	// Phase 2: find the leftmost match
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

	// Phase 3: find the rightmost match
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
	const newMax = rightLo;

	return [newMin, newMax];
}

// ============================================================================
// Variant 1: Recursive DFS with binary search
// ============================================================================

export function searchRecursiveBinary(
	connections: Connections,
	grid: Grid,
	dict: Dictionary,
	dictMin: number,
	dictMax: number,
	currentPath: number[],
	next: number[],
	seen: number,
	found: (word: string, path: number[]) => void,
): void {
	for (const connection of next) {
		const mask = 1 << connection;
		if ((seen & mask) !== 0) continue;

		currentPath.push(connection);
		const prefix = currentPath.map((i) => grid[i]).join("");

		const range = findPrefixRange(dict, prefix, dictMin, dictMax);
		if (range === null) {
			currentPath.pop();
			continue;
		}

		const [newMin, newMax] = range;

		if (dict[newMin] === prefix) {
			found(prefix, [...currentPath]);
		}

		searchRecursiveBinary(
			connections,
			grid,
			dict,
			newMin,
			newMax,
			currentPath,
			connections[connection],
			seen | mask,
			found,
		);

		currentPath.pop();
	}
}

// ============================================================================
// Variant 2: Iterative DFS with binary search (explicit stack)
// ============================================================================

interface BinarySearchState {
	path: number;
	prefix: string;
	dictMin: number;
	dictMax: number;
	nextIndex: number;
	nextConnections: number[];
}

export function searchIterativeBinary(
	connections: Connections,
	grid: Grid,
	dict: Dictionary,
	found: (word: string, path: number[]) => void,
): void {
	const initialConnections = grid.split("").map((_, i) => i);
	const stack: BinarySearchState[] = [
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
			stack.pop();
			if (state.path !== -1) {
				seen &= ~(1 << state.path);
			}
			continue;
		}

		const connection = state.nextConnections[state.nextIndex];
		state.nextIndex++;

		const mask = 1 << connection;
		if ((seen & mask) !== 0) continue;

		const prefix = state.prefix + grid[connection];

		const range = findPrefixRange(dict, prefix, state.dictMin, state.dictMax);
		if (range === null) continue;

		const [newMin, newMax] = range;

		if (dict[newMin] === prefix) {
			const path = stack.map((s) => s.path).filter((p) => p !== -1);
			path.push(connection);
			found(prefix, path);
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
}

// ============================================================================
// Variant 3: Recursive DFS with trie
// ============================================================================

const TRIE_A = "a".charCodeAt(0);
const TRIE_Z = "z".charCodeAt(0);

export function searchRecursiveTrie(
	connections: Connections,
	grid: Grid,
	trie: Trie,
	currentPath: number[],
	next: number[],
	seen: number,
	found: (word: string, path: number[]) => void,
): void {
	for (const connection of next) {
		const mask = 1 << connection;
		if ((seen & mask) !== 0) continue;

		const c = grid[connection].charCodeAt(0);
		const trieNode =
			c >= TRIE_A && c <= TRIE_Z ? trie[c - TRIE_A] : null;
		if (!trieNode) continue;

		currentPath.push(connection);
		const prefix = currentPath.map((i) => grid[i]).join("");

		if (trieNode[TRIE_SELF]) {
			found(prefix, [...currentPath]);
		}

		searchRecursiveTrie(
			connections,
			grid,
			trieNode,
			currentPath,
			connections[connection],
			seen | mask,
			found,
		);

		currentPath.pop();
	}
}

// ============================================================================
// Variant 4: Iterative DFS with trie (explicit stack)
// ============================================================================

interface TrieSearchState {
	path: number;
	trieNode: Trie;
	nextIndex: number;
	nextConnections: number[];
}

export function searchIterativeTrie(
	connections: Connections,
	grid: Grid,
	trie: Trie,
	found: (word: string, path: number[]) => void,
): void {
	const initialConnections = grid.split("").map((_, i) => i);
	const stack: TrieSearchState[] = [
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
			stack.pop();
			if (state.path !== -1) {
				seen &= ~(1 << state.path);
			}
			continue;
		}

		const connection = state.nextConnections[state.nextIndex];
		state.nextIndex++;

		const mask = 1 << connection;
		if ((seen & mask) !== 0) continue;

		const c = grid[connection].charCodeAt(0);
		const trieNode =
			c >= TRIE_A && c <= TRIE_Z ? state.trieNode[c - TRIE_A] : null;
		if (!trieNode) continue;

		const path = stack.map((s) => s.path).filter((p) => p !== -1);
		path.push(connection);
		const prefix = path.map((i) => grid[i]).join("");

		if (trieNode[TRIE_SELF]) {
			found(prefix, [...path]);
		}

		seen |= mask;
		stack.push({
			path: connection,
			trieNode,
			nextIndex: 0,
			nextConnections: connections[connection],
		});
	}
}

// ============================================================================
// Public API
// ============================================================================

/** Which algorithm variant to use for findWords. */
export type SearchVariant =
	| "recursive-binary"
	| "iterative-binary"
	| "recursive-trie"
	| "iterative-trie";

/**
 * Find all words in a grid using the specified algorithm variant.
 *
 * @param connections - Grid adjacency list
 * @param grid - Flat string of letters
 * @param dict - Sorted dictionary
 * @param variant - Which algorithm to use (default: "iterative-binary")
 * @returns All found words with their paths
 */
export function findWords(
	connections: Connections,
	grid: Grid,
	dict: Dictionary,
	variant: SearchVariant = "iterative-binary",
): FoundWord[] {
	const foundWords = new Map<string, number[][]>();
	const onFound = (word: string, path: number[]) => {
		const existing = foundWords.get(word);
		if (existing) {
			existing.push(path);
		} else {
			foundWords.set(word, [path]);
		}
	};

	const allTiles = grid.split("").map((_, i) => i);

	switch (variant) {
		case "recursive-binary":
			searchRecursiveBinary(
				connections, grid, dict, 0, dict.length - 1, [], allTiles, 0, onFound,
			);
			break;
		case "iterative-binary":
			searchIterativeBinary(connections, grid, dict, onFound);
			break;
		case "recursive-trie":
			searchRecursiveTrie(
				connections, grid, dictToTrie(dict), [], allTiles, 0, onFound,
			);
			break;
		case "iterative-trie":
			searchIterativeTrie(connections, grid, dictToTrie(dict), onFound);
			break;
	}

	return Array.from(foundWords.entries()).map(([word, paths]) => ({
		word,
		paths,
	}));
}
