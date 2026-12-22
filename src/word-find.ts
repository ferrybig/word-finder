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
	// Bitmask for visited positions
	seen: number,
	// Callback when a word is found
	found: (word: string, path: number[]) => void,
) {
	//console.groupCollapsed('Current path:', currentPath.join(' → '), 'Next:', next.join(', '));
	//const currentWord = currentPath.map(i => data[i]).join('');
	for (const connection of next) {
		const mask = 1 << connection;
		if ((seen & mask) !== 0) {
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
				seen | (1 << connection),
				found,
			);
		} finally {
			currentPath.pop();
		}
	}
	//console.groupEnd();
}

function findWordIteratively(
	connections: number[][],
	grid: string,
	// Sorted dictionary
	dict: string[],
	// Callback when a word is found
	found: (word: string, path: number[]) => void,
) {
	type State = {
		path: number;
		currentWord: string;
		dictMin: number;
		dictMax: number;
		nextIndex: number;
		nextConnections: number[];
	};

	// Initialize with all starting positions
	const initialConnections = grid.split("").map((_, i) => i);
	const stack: State[] = [{
		path: -1,
		currentWord: '',
		dictMin: 0,
		dictMax: dict.length - 1,
		nextIndex: 0,
		nextConnections: initialConnections
	}];
	let seen = 0;

	while (stack.length > 0) {
		const state = stack[stack.length - 1];

		// If we've processed all connections at this level, pop the state
		if (state.nextIndex >= state.nextConnections.length) {
			stack.pop();
			// Clear the bit for this path when popping
			if (state.path !== -1) {
				seen &= ~(1 << state.path);
			}
			continue;
		}

		const connection = state.nextConnections[state.nextIndex];
		state.nextIndex++;

		// Skip if already in path
		// This supports up to 31 letters in the grid, which is more than enough for a 4x4 grid (16 letters)
		const mask = 1 << connection;
		if ((seen & mask) !== 0) {
			continue;
		}

		const currentWord = state.currentWord + grid[connection];

		let newDictMin = state.dictMin;
		let newDictMax = state.dictMax;
		// Use binary search to find an index matching the new prefix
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
			const path = [];
			for (let i = 1; i < stack.length; i++) {
				path.push(stack[i].path);
			}
			path.push(connection);
			found(currentWord, path);
		}

		// Set the bit and push new state to explore further
		seen |= mask;
		stack.push({
			path: connection,
			currentWord: currentWord,
			dictMin: newDictMin,
			dictMax: newDictMax,
			nextIndex: 0,
			nextConnections: connections[connection]
		});
	}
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
	// Bitmask for visited positions
	seen: number,
	// Callback when a word is found
	found: (word: string, path: number[]) => void,
) {
	//console.groupCollapsed('Current path:', currentPath.join(' → '), 'Next:', next.join(', '));
	//const currentWord = currentPath.map(i => data[i]).join('');
	for (const connection of next) {
		const mask = 1 << connection;
		if ((seen & mask) !== 0) {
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
				seen | (1 << connection),
				found,
			);
		} finally {
			currentPath.pop();
			triePath.pop();
		}
	}
	//console.groupEnd();
}


function findWordIterativelyTrie(
	connections: number[][],
	grid: string,
	// Sorted dictionary
	trie: Trie,
	// Callback when a word is found
	found: (word: string, path: number[]) => void,
) {
	type State = {
		path: number;
		trieNode: Trie;
		nextIndex: number;
		nextConnections: number[];
	};

	// Initialize with all starting positions
	const initialConnections = grid.split("").map((_, i) => i);
	const stack: State[] = [{
		path: -1,
		trieNode: trie,
		nextIndex: 0,
		nextConnections: initialConnections
	}];
	let seen = 0;

	while (stack.length > 0) {
		const state = stack[stack.length - 1];

		// If we've processed all connections at this level, pop the state
		if (state.nextIndex >= state.nextConnections.length) {
			stack.pop();
			// Clear the bit for this path when popping
			if (state.path !== -1) {
				seen &= ~(1 << state.path);
			}
			continue;
		}

		const connection = state.nextConnections[state.nextIndex];
		state.nextIndex++;

		// Skip if already in path
		// This supports up to 31 letters in the grid, which is more than enough for a 4x4 grid (16 letters)
		const mask = 1 << connection;
		if ((seen & mask) !== 0) {
			continue;
		}

		const c = grid[connection].charCodeAt(0);
		const trieNode = c >= TRIE_A && c <= TRIE_Z ? state.trieNode[c - TRIE_A] : null;

		if (!trieNode) {
			// No words with this prefix
			continue;
		}

		// Check if we have a full word
		if (trieNode[TRIE_SELF]) {
			const path = [];
			let word = '';
			for(let i = 1; i < stack.length; i++) {
				path.push(stack[i].path);
				word += grid[stack[i].path];
			}
			path.push(connection);
			word += grid[connection];
			found(word, path);
		}

		// Set the bit and push new state to explore further
		seen |= mask;
		stack.push({
			path: connection,
			trieNode: trieNode,
			nextIndex: 0,
			nextConnections: connections[connection]
		});
	}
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
	console.time('Creating trie for dictionary');
	const newTrie = makeTrie(dict);
	dictToTrieMap.set(dict, newTrie);
	console.log('Created trie for dictionary', { dict, newTrie });
	console.timeEnd('Creating trie for dictionary');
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

	const onFound = (word: string, path: number[]) => {
		const res = foundWords.get(word);
		if (!res) {
			foundWords.set(word, [path]);
		} else {
			res.push(path);
		}
	}

	// Choose implementation:
	// 1. findWordRecursively - Original recursive with binary search
	// 2. findWordIteratively - Iterative with binary search (NEW)
	// 3. findWordRecursivelyTrie - Recursive with trie
	// 4. findWordIterativelyTrie - Iterative with trie (fastest, but 1s startup)

	// findWordRecursively(
	// 	connections,
	// 	grid,
	// 	dict,
	// 	0,
	// 	dict.length - 1,
	// 	[],
	// 	indexesOfGrid,
	// 	0,
	// 	onFound,
	// );

	findWordIteratively(
		connections,
		grid,
		dict,
		onFound,
	);

	// findWordRecursivelyTrie(
	// 	connections,
	// 	grid,
	// 	dictToTrie(dict),
	// 	[],
	// 	[],
	// 	indexesOfGrid,
	// 	0,
	// 	onFound
	// );

	// findWordIterativelyTrie(
	// 	connections,
	// 	grid,
	// 	dictToTrie(dict),
	// 	onFound
	// );

	const res = Array.from(foundWords.entries()).map(([word, paths]) => ({
		word,
		paths,
	}));
	//console.timeEnd("findWords");
	return res;
}
