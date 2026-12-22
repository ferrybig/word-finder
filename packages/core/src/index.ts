/**
 * @word-finder/core
 *
 * Core algorithms for word grid search and generation.
 * Supports Boggle/Squares-style word games with 8-directional adjacency.
 *
 * @example
 * ```ts
 * import { findWords, buildConnections, makeGoodRandomGrid } from "@word-finder/core";
 *
 * const connections = buildConnections(4);
 * const dict = ["cat", "dog", "rat", "bat"]; // must be sorted
 * const grid = "cabdognratcharxx"; // 4x4 grid as flat string
 *
 * // Find all words
 * const words = findWords(connections, grid, dict);
 *
 * // Generate a good puzzle board
 * const goodGrid = makeGoodRandomGrid(16, { connections, dict });
 * ```
 */

// Types
export type {
	FoundWord,
	Connections,
	Grid,
	Dictionary,
	GridScore,
	GenerateOptions,
	ScoreOptions,
} from "./types.js";

// Connections
export {
	buildConnections,
	buildHexConnections,
	connections4x4,
	hexConnections4x4,
} from "./connections.js";

// Trie
export {
	makeTrie,
	dictToTrie,
	trieLookup,
	trieHasWord,
	TRIE_SELF,
	type Trie,
} from "./trie.js";

// Word search
export {
	findWords,
	searchRecursiveBinary,
	searchIterativeBinary,
	searchRecursiveTrie,
	searchIterativeTrie,
	type SearchVariant,
} from "./word-find.js";

// Scoring
export { scoreGrid, generateUsedCounts } from "./score.js";

// Generation
export {
	makeRandomGrid,
	makeGoodRandomGrid,
} from "./generate.js";
