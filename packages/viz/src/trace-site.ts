/**
 * Trace event types for the word-finder visualizer.
 *
 * The traced-search.ts module emits these events as it executes each
 * algorithm variant. The UI replays them step-by-step.
 */

export interface TraceEvent {
	/** Sequence number of this event. */
	seq: number;
	/** What happened. */
	action: "explore" | "found-word" | "dead-end" | "backtrack";
	/** Tile index being processed. */
	tile: number;
	/** Current path (tile indices). */
	path: number[];
	/** Current prefix string. */
	prefix: string;
	/** For binary search: [min, max] dictionary range. */
	dictRange?: [number, number];
	/** For trie search: depth in the trie. */
	trieDepth?: number;
	/** The word found (for "found-word" action). */
	word?: string;
	/** Additional detail. */
	detail?: string;
	/** Source file and line that generated this event. */
	site: { file: string; line: number };
}
