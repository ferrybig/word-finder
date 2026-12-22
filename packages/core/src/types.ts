/**
 * Shared types for the word grid solver and generator.
 */

/** A word found in the grid, with all paths that spell it. */
export interface FoundWord {
	word: string;
	/** Each path is a list of tile indices (0-15 for a 4x4 grid). */
	paths: number[][];
}

/** Adjacency list: connections[i] lists tile indices adjacent to tile i. */
export type Connections = number[][];

/** A 4x4 (or NxN) grid represented as a flat string of letters. */
export type Grid = string;

/** Dictionary type — a sorted array of lowercase words. */
export type Dictionary = string[];

/** Result of scoring a grid. */
export interface GridScore {
	score: number;
	/** Per-tile usage: [timesAsStart, timesInAnyPath] for each tile. */
	used: [number, number][];
	wordCount: number;
	badWordCount: number;
}

/** Options for grid generation. */
export interface GenerateOptions {
	connections: Connections;
	dict: Dictionary;
	blacklistedWords?: { has: (input: string) => boolean } | null;
	/** Number of candidate boards to maintain. */
	childCount?: number;
	/** Number of mutations per child per iteration. */
	birthCount?: number;
	/** Number of generations to run. */
	iterationCount?: number;
}

/** Options for scoring a grid. */
export interface ScoreOptions {
	/** Maximum vowels before penalty kicks in. */
	klinkersMax?: number;
	/** Exponential factor for word length scoring. */
	lengthFactor?: number;
	blacklistedWords?: { has: (input: string) => boolean } | null;
}
