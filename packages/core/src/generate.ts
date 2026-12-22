/**
 * Genetic algorithm for generating high-quality word grids.
 *
 * Starts with random boards, scores them, then iteratively mutates the
 * most promising candidates. The key insight: tiles that appear in few
 * or no words get mutated more aggressively (weight = 10 for unused,
 * 1/count for used), pushing the board toward better letter distribution.
 */

import type {
	Connections,
	Dictionary,
	GenerateOptions,
	Grid,
} from "./types.js";
import { findWords, type SearchVariant } from "./word-find.js";
import { scoreGrid, generateUsedCounts } from "./score.js";

const LETTERS = "abcdefghijklmnopqrstuvwxyz";

/**
 * Create a completely random grid.
 *
 * @param size - Number of tiles
 * @returns A random grid string
 */
export function makeRandomGrid(size: number): Grid {
	let result = "";
	for (let i = 0; i < size; i++) {
		result += LETTERS[Math.floor(Math.random() * LETTERS.length)];
	}
	return result;
}

interface ScoredGrid {
	grid: Grid;
	score: number;
	used: [number, number][];
	wordCount: number;
}

/**
 * Pick a tile index to mutate, weighted by how little the tile is used.
 * Unused tiles (count=0) get weight 10; used tiles get weight 1/count.
 */
function pickMutationTile(used: [number, number][]): number {
	let total = 0;
	for (const [, count] of used) {
		total += count === 0 ? 10 : 1 / count;
	}

	let rnd = Math.random() * total;
	let key = 0;
	for (; key < used.length && rnd > 0; key++) {
		const count = used[key][1];
		rnd -= count === 0 ? 10 : 1 / count;
	}
	return Math.max(0, key - 1);
}

/**
 * Generate a high-quality word grid using a genetic algorithm.
 *
 * @param size - Number of tiles (e.g. 16 for 4x4)
 * @param options - Generation options
 * @param variant - Which search algorithm to use
 * @returns The best grid found
 */
export function makeGoodRandomGrid(
	size: number,
	options: GenerateOptions,
	variant: SearchVariant = "iterative-binary",
): Grid {
	const {
		connections,
		dict,
		blacklistedWords,
		childCount = 4,
		iterationCount = 64,
		birthCount = 1,
	} = options;

	const scores = new Map<string, ScoredGrid>();

	function scoreOf(grid: Grid): ScoredGrid {
		const cached = scores.get(grid);
		if (cached) return cached;

		const found = findWords(connections, grid, dict, variant);
		const scored: ScoredGrid = {
			grid,
			score: scoreGrid(found, grid, { blacklistedWords }),
			used: generateUsedCounts(found, grid.length),
			wordCount: found.length,
		};
		scores.set(grid, scored);
		return scored;
	}

	let children: Grid[] = [];
	for (let i = 0; i < childCount; i++) {
		children.push(makeRandomGrid(size));
	}

	for (let iteration = 0; iteration < iterationCount; iteration++) {
		for (const grid of children) {
			scoreOf(grid);
		}

		const newChildren: Grid[] = [];
		for (let i = 0; i < childCount; i++) {
			const parent = children[i];
			const parentScore = scoreOf(parent);

			for (let j = 0; j < birthCount; j++) {
				const key = pickMutationTile(parentScore.used);
				const char =
					LETTERS[Math.floor(Math.random() * LETTERS.length)];
				newChildren.push(
					parent.substring(0, key) + char + parent.substring(key + 1),
				);
			}
		}
		children.push(...newChildren);

		for (const grid of children) {
			scoreOf(grid);
		}

		children.sort((a, b) => scoreOf(b).score - scoreOf(a).score);
		children.splice(childCount);
	}

	return children[0];
}
