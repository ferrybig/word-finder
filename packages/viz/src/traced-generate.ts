/**
 * Traced genetic algorithm — instrumented version of the core generation
 * for step-through visualization.
 *
 * Emits GenerationEvent records at each step so the UI can replay the
 * evolution: candidate boards, scores, mutations, and selection.
 */

import {
	buildConnections,
	findWords,
	scoreGrid,
	generateUsedCounts,
	type Connections,
	type Dictionary,
	type Grid,
} from "@word-finder/core";

// ============================================================================
// Event types
// ============================================================================

export interface BoardState {
	grid: Grid;
	score: number;
	wordCount: number;
	used: [number, number][];
}

export interface MutationEvent {
	type: "mutation";
	generation: number;
	parentGrid: Grid;
	tileIndex: number;
	oldChar: string;
	newChar: string;
	/** Why this tile was chosen: its usage count and weight. */
	tileUsage: number;
	tileWeight: number;
	childGrid: Grid;
}

export interface GenerationEvent {
	type: "generation";
	generation: number;
	boards: BoardState[];
	mutations: MutationEvent[];
	bestScore: number;
	avgScore: number;
}

export type GenEvent = MutationEvent | GenerationEvent;

export interface GenerationTrace {
	events: GenEvent[];
	generations: GenerationEvent[];
	bestGrid: Grid;
	bestScore: number;
	totalSearches: number;
}

// ============================================================================
// Traced generation
// ============================================================================

const LETTERS = "abcdefghijklmnopqrstuvwxyz";

function makeRandomGrid(size: number): Grid {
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

function pickMutationTile(used: [number, number][]): { index: number; usage: number; weight: number } {
	let total = 0;
	const weights: number[] = [];
	for (const [, count] of used) {
		const w = count === 0 ? 10 : 1 / count;
		weights.push(w);
		total += w;
	}

	let rnd = Math.random() * total;
	let key = 0;
	for (; key < used.length && rnd > 0; key++) {
		rnd -= weights[key];
	}
	key = Math.max(0, key - 1);

	return {
		index: key,
		usage: used[key][1],
		weight: weights[key],
	};
}

export interface TraceGenerateOptions {
	connections: Connections;
	dict: Dictionary;
	size?: number;
	childCount?: number;
	iterationCount?: number;
	birthCount?: number;
	/** Seed for reproducible runs. */
	seed?: number;
}

/**
 * Run the genetic algorithm with full tracing.
 * Returns all events that the UI can replay step-by-step.
 */
export function traceGenerate(options: TraceGenerateOptions): GenerationTrace {
	const {
		connections,
		dict,
		size = 16,
		childCount = 4,
		iterationCount = 32,
		birthCount = 1,
	} = options;

	const events: GenEvent[] = [];
	const generations: GenerationEvent[] = [];
	const scores = new Map<string, ScoredGrid>();
	let totalSearches = 0;

	function scoreOf(grid: Grid): ScoredGrid {
		const cached = scores.get(grid);
		if (cached) return cached;

		totalSearches++;
		const found = findWords(connections, grid, dict, "iterative-binary");
		const scored: ScoredGrid = {
			grid,
			score: scoreGrid(found, grid),
			used: generateUsedCounts(found, grid.length),
			wordCount: found.length,
		};
		scores.set(grid, scored);
		return scored;
	}

	// Initialize population
	let children: Grid[] = [];
	for (let i = 0; i < childCount; i++) {
		children.push(makeRandomGrid(size));
	}

	for (let gen = 0; gen < iterationCount; gen++) {
		// Score all current children
		for (const grid of children) {
			scoreOf(grid);
		}

		// Create mutations
		const mutations: MutationEvent[] = [];
		const newChildren: Grid[] = [];
		for (let i = 0; i < childCount; i++) {
			const parent = children[i];
			const parentScore = scoreOf(parent);

			for (let j = 0; j < birthCount; j++) {
				const pick = pickMutationTile(parentScore.used);
				const char = LETTERS[Math.floor(Math.random() * LETTERS.length)];
				const child =
					parent.substring(0, pick.index) + char + parent.substring(pick.index + 1);

				const mutation: MutationEvent = {
					type: "mutation",
					generation: gen,
					parentGrid: parent,
					tileIndex: pick.index,
					oldChar: parent[pick.index],
					newChar: char,
					tileUsage: pick.usage,
					tileWeight: pick.weight,
					childGrid: child,
				};
				mutations.push(mutation);
				events.push(mutation);
				newChildren.push(child);
			}
		}
		children.push(...newChildren);

		// Score new children
		for (const grid of children) {
			scoreOf(grid);
		}

		// Sort by score and keep top childCount
		children.sort((a, b) => scoreOf(b).score - scoreOf(a).score);
		children.splice(childCount);

		// Record generation summary
		const boards: BoardState[] = children.map((grid) => {
			const s = scoreOf(grid);
			return {
				grid,
				score: s.score,
				wordCount: s.wordCount,
				used: s.used,
			};
		});

		const bestScore = boards[0]?.score ?? 0;
		const avgScore = boards.reduce((sum, b) => sum + b.score, 0) / boards.length;

		const genEvent: GenerationEvent = {
			type: "generation",
			generation: gen,
			boards,
			mutations,
			bestScore,
			avgScore,
		};
		generations.push(genEvent);
		events.push(genEvent);
	}

	const best = scoreOf(children[0]);

	return {
		events,
		generations,
		bestGrid: children[0],
		bestScore: best.score,
		totalSearches,
	};
}
