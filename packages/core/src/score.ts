/**
 * Grid scoring: evaluate how "good" a word grid is as a puzzle.
 *
 * The score balances several factors:
 * - More words = higher score
 * - Longer words = exponentially higher score (LENGTH_FACTOR^length)
 * - Even tile usage = higher score (penalizes unused tiles)
 * - Not too many vowels = higher score (klinkers penalty)
 * - No blacklisted words = required (blacklisted = negative score)
 */

import type { FoundWord, Grid, ScoreOptions } from "./types.js";

const DEFAULT_KLINKERS_MAX = 5;
const DEFAULT_LENGTH_FACTOR = 2;

/**
 * Score a grid based on the words found in it.
 *
 * @param found - Words found in the grid
 * @param grid - The grid being scored
 * @param options - Scoring options
 * @returns The score (higher = better puzzle)
 */
export function scoreGrid(
	found: FoundWord[],
	grid: Grid,
	options: ScoreOptions = {},
): number {
	const {
		klinkersMax = DEFAULT_KLINKERS_MAX,
		lengthFactor = DEFAULT_LENGTH_FACTOR,
		blacklistedWords,
	} = options;

	let score = 0;
	let bad = 0;
	let klinkers = 0;
	const usedTiles: number[] = new Array(grid.length).fill(0);

	for (let i = 0; i < grid.length; i++) {
		if ("aeiou".includes(grid[i])) {
			klinkers++;
		}
	}

	for (const entry of found) {
		const isBad = blacklistedWords?.has(entry.word);
		if (isBad) {
			bad++;
		}

		// Distribute usage across all paths for this word
		for (const p of entry.paths[0]) {
			usedTiles[p] += 1 / entry.paths.length;
		}

		score += lengthFactor ** entry.word.length;
	}

	if (bad > 0) return -bad;

	// Tiles that barely get used score lower
	const lowestUsage = Math.max(0.1, Math.min(...usedTiles));
	// A better spread through the board gives a higher score
	const spread =
		(usedTiles.length > 0
			? (Math.max(...usedTiles) - Math.min(...usedTiles)) / 10 + 1
			: 1);

	const divider =
		klinkers <= klinkersMax ? 1 : 2 ** (klinkers - klinkersMax);

	return (score * lowestUsage) / spread / divider;
}

/**
 * Count how many times each tile is used across all found words.
 *
 * @param words - Words found in the grid
 * @param size - Number of tiles in the grid
 * @returns Array of [timesAsStart, timesInAnyPath] per tile
 */
export function generateUsedCounts(
	words: FoundWord[],
	size: number,
): [number, number][] {
	const usedCounts: [number, number][] = [];
	for (let i = 0; i < size; i++) {
		usedCounts.push([0, 0]);
	}

	for (const entry of words) {
		if (entry.paths.length === 0) continue;
		usedCounts[entry.paths[0][0]][0]++;
		for (const p of entry.paths[0]) {
			usedCounts[p][1]++;
		}
	}

	return usedCounts;
}
