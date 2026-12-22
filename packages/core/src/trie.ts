/**
 * Trie (prefix tree) implementation for fast dictionary prefix lookups.
 *
 * The trie is stored as a flat array-based structure where each node is an
 * array of 27 entries: 26 for letters a-z, plus one sentinel (TRIE_SELF)
 * marking the end of a complete word.
 *
 * Trade-off: building the trie takes ~1 second for a large dictionary,
 * but once built, prefix lookups are O(1) per character instead of
 * O(log n) binary searches.
 */

import type { Dictionary } from "./types.js";

const TRIE_A = "a".charCodeAt(0);
const TRIE_Z = "z".charCodeAt(0);
/** Sentinel index marking "a complete word ends here". */
export const TRIE_SELF = TRIE_Z + 1 - TRIE_A; // 26

/** A trie node: 26 letter slots + 1 self marker. */
export type Trie = (Trie | null)[];

function makeTrieNode(): Trie {
	const node: Trie = new Array(TRIE_SELF + 1).fill(null);
	return node;
}

/**
 * Build a trie from a sorted dictionary.
 *
 * @param dict - Sorted array of lowercase words (a-z only)
 * @returns The root trie node
 */
export function makeTrie(dict: Dictionary): Trie {
	const root = makeTrieNode();
	const selfNode = makeTrieNode();

	for (const word of dict) {
		let node = root;
		for (let i = 0; i < word.length; i++) {
			const char = word.charCodeAt(i);
			if (char < TRIE_A || char > TRIE_Z) {
				// Skip invalid characters
				continue;
			}
			const cIndex = char - TRIE_A;
			let entry = node[cIndex];
			if (!entry) {
				node[cIndex] = entry = makeTrieNode();
			}
			node = entry;
		}
		node[TRIE_SELF] = selfNode;
	}

	return root;
}

/** Cache tries by dictionary reference to avoid rebuilding. */
const trieCache = new WeakMap<Dictionary, Trie>();

/**
 * Get or build a trie for a dictionary. Results are cached by dictionary
 * reference, so calling this multiple times with the same array is cheap.
 *
 * @param dict - Sorted array of lowercase words
 * @returns The trie root node
 */
export function dictToTrie(dict: Dictionary): Trie {
	const cached = trieCache.get(dict);
	if (cached) return cached;

	const trie = makeTrie(dict);
	trieCache.set(dict, trie);
	return trie;
}

/**
 * Look up a prefix in the trie.
 *
 * @param trie - The trie root
 * @param prefix - The prefix to look up
 * @returns The trie node at this prefix, or null if no words match
 */
export function trieLookup(trie: Trie, prefix: string): Trie | null {
	let node = trie;
	for (let i = 0; i < prefix.length; i++) {
		const char = prefix.charCodeAt(i);
		if (char < TRIE_A || char > TRIE_Z) return null;
		const next = node[char - TRIE_A];
		if (!next) return null;
		node = next;
	}
	return node;
}

/**
 * Check if a complete word exists in the trie.
 *
 * @param trie - The trie root
 * @param word - The word to check
 * @returns true if the word is in the dictionary
 */
export function trieHasWord(trie: Trie, word: string): boolean {
	const node = trieLookup(trie, word);
	return node !== null && node[TRIE_SELF] !== null;
}
