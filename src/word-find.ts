export interface FoundWord {
	word: string;
	paths: number[][];
}

function findWordRecursively(
	connections: number[][],
	grid: string,
	// Sorted dictionary
	dict: string[],
	// Minium index in dict to consider
	dictMin: number,
	// Maximum index in dict to consider
	dictMax: number,
	// Currently explored path
	currentPath: number[],
	// Next routes
	next: number[],
	// Callback when a word is found
	found: (word: string, path: number[]) => void,
) {
	//console.groupCollapsed('Current path:', currentPath.join(' → '), 'Next:', next.join(', '));
	//const currentWord = currentPath.map(i => data[i]).join('');
	for (const connection of next) {
		if (currentPath.includes(connection)) {
			continue;
		}
		try {
			currentPath.push(connection);
			const currentWord = currentPath.map((i) => grid[i]).join("");
			//console.log('Exploring', currentWord, 'path:', currentPath.join(' → '));

			let newDictMin = dictMin;
			let newDictMax = dictMax;
			// Use binary search to find the an index matching the new prefix
			let foundIndex = -1;
			while (newDictMin <= newDictMax) {
				const mid = Math.floor((newDictMin + newDictMax) / 2);
				const dictWord = dict[mid].slice(0, currentWord.length);
				if (dictWord === currentWord) {
					foundIndex = mid;
					break;
				} else if (dictWord < currentWord) {
					newDictMin = mid + 1;
				} else {
					newDictMax = mid - 1;
				}
			}
			if (foundIndex === -1) {
				// No words with this prefix
				//console.log('No words with prefix', currentWord, currentPath.join(' → '));
				continue;
			}

			// Narrow down dictionary range
			let newDictMinMin = newDictMin;
			let newDictMinMax = foundIndex;
			while (newDictMinMin < newDictMinMax) {
				const mid = Math.floor((newDictMinMin + newDictMinMax) / 2);
				const dictWord = dict[mid].slice(0, currentWord.length);
				if (dictWord === currentWord) {
					newDictMinMax = mid;
				} else {
					newDictMinMin = mid + 1;
				}
			}
			newDictMin = newDictMinMin;

			let newDictMaxMin = foundIndex;
			let newDictMaxMax = newDictMax;
			while (newDictMaxMin < newDictMaxMax) {
				const mid = Math.floor((newDictMaxMin + newDictMaxMax + 1) / 2);
				const dictWord = dict[mid].slice(0, currentWord.length);
				if (dictWord === currentWord) {
					newDictMaxMin = mid;
				} else {
					newDictMaxMax = mid - 1;
				}
			}
			newDictMax = newDictMaxMin;

			// Check if we have a full word
			if (dict[newDictMin] === currentWord) {
				found(currentWord, [...currentPath]);
			}

			// Continue searching
			findWordRecursively(
				connections,
				grid,
				dict,
				newDictMin,
				newDictMax,
				currentPath,
				connections[connection],
				found,
			);
		} finally {
			currentPath.pop();
		}
	}
	//console.groupEnd();
}


const TRIE_A = 'a'.charCodeAt(0);
const TRIE_Z = 'z'.charCodeAt(0);
const TRIE_SELF = TRIE_Z + 1;
type Trie = (Trie | null)[]
function findWordRecursivelyTrie(
	connections: number[][],
	grid: string,
	// Sorted dictionary
	trie: Trie,
	// Current path in the trie
	triePath: number[],
	// Currently explored path
	currentPath: number[],
	// Next routes
	next: number[],
	// Callback when a word is found
	found: (word: string, path: number[]) => void,
) {
	//console.groupCollapsed('Current path:', currentPath.join(' → '), 'Next:', next.join(', '));
	//const currentWord = currentPath.map(i => data[i]).join('');
	for (const connection of next) {
		if (currentPath.includes(connection)) {
			continue;
		}
		const c = grid[connection].charCodeAt(0);
		const trieNode = c >= TRIE_A && c <= TRIE_Z ? trie[c - TRIE_A] : null;
		if (!trieNode) {
			// No words with this prefix
			//console.log('No words with prefix', currentWord, currentPath.join(' → '));
			continue;
		}
		try {
			currentPath.push(connection);
			triePath.push(c - TRIE_A);

			// Check if we have a full word
			if (trieNode[TRIE_SELF]) {
				found(currentPath.map(i => grid[i]).join(''), [...currentPath]);
			}

			// Continue searching
			findWordRecursivelyTrie(
				connections,
				grid,
				trieNode,
				triePath,
				currentPath,
				connections[connection],
				found,
			);
		} finally {
			currentPath.pop();
			triePath.pop();
		}
	}
	//console.groupEnd();
}


function makeTrieNode(): Trie {
	const newNode: Trie = [];
	for (let i = TRIE_A; i <= TRIE_SELF; i++) {
		newNode.push(null);
	}
	return newNode;
}

function makeTrie(dict: string[]): Trie {
	const trie = makeTrieNode();
	const selfNode = makeTrieNode();
	for (const word of dict) {
		let node = trie;
		for (let i = 0; i < word.length; i++) {
			const char = word.charCodeAt(i)
			if (char < TRIE_A || char > TRIE_Z) {
				//throw new Error(`Invalid character '${word[i]}' in word '${word}'`);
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
	return trie;
}
const dictToTrieMap = new WeakMap<string[], Trie>();
export function dictToTrie(dict: string[]): Trie {
	const trie = dictToTrieMap.get(dict);
	if (trie) {
		return trie;
	}
	const newTrie = makeTrie(dict);
	dictToTrieMap.set(dict, newTrie);
	console.log('Created trie for dictionary', { dict, newTrie });
	return newTrie;
}


export function findWords(
	connections: number[][],
	grid: string,
	dict: string[],
): FoundWord[] {
	//console.time("findWords");
	const foundWords: Map<string, number[][]> = new Map();
	const indexesOfGrid = grid.split("").map((_, i) => i);
	// findWordRecursively(
	// 	connections,
	// 	grid,
	// 	dict,
	// 	0,
	// 	dict.length - 1,
	// 	[],
	// 	indexesOfGrid,
	// 	(word, path) => {
	// 		const res = foundWords.get(word);
	// 		if (!res) {
	// 			foundWords.set(word, [path]);
	// 		} else {
	// 			res.push(path);
	// 		}
	// 	},
	// );
	findWordRecursivelyTrie(
		connections,
		grid,
		dictToTrie(dict),
		[],
		[],
		indexesOfGrid,
		(word, path) => {
			const res = foundWords.get(word);
			if (!res) {
				foundWords.set(word, [path]);
			} else {
				res.push(path);
			}
		}
	);
	const res = Array.from(foundWords.entries()).map(([word, paths]) => ({
		word,
		paths,
	}));
	//console.timeEnd("findWords");
	return res;
}
