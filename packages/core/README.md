# @word-finder/core

Core algorithms for word grid search and generation, extracted from the
word-finder project. Supports Boggle/Squares-style word games with
8-directional adjacency (horizontal, vertical, diagonal).

## Installation

```bash
npm install @word-finder/core
```

## Usage

```ts
import {
  buildConnections,
  findWords,
  findWordsTrace,
  makeGoodRandomGrid,
  makeGoodRandomGridTrace,
  scoreGrid,
  dictToTrie,
} from "@word-finder/core";

// Build adjacency for a 4x4 grid
const connections = buildConnections(4);

// Your dictionary MUST be sorted alphabetically
const dict = ["bat", "cat", "dog", "rat"];

// Find all words in a grid
const grid = "cabdognratchar"; // 4x4 as flat string
const words = findWords(connections, grid, dict);
// => [{ word: "cat", paths: [[0,1,5]] }, ...]

// Choose an algorithm variant
const words2 = findWords(connections, grid, dict, "iterative-trie");

// Trace execution for visualization
const trace = findWordsTrace(connections, grid, dict, "recursive-binary");
// => { steps: [...], words: [...], stepCount: N }

// Generate a high-quality puzzle board
const goodGrid = makeGoodRandomGrid(16, { connections, dict });

// Trace the generation process
const genTrace = makeGoodRandomGridTrace(16, { connections, dict });
// => { steps: [...], best: "...", totalSearches: N }

// Score a grid
const score = scoreGrid(words, grid);
```

## API

### Search algorithms

Four variants with different trade-offs:

| Variant | Prefix lookup | Build time | Search speed |
|---|---|---|---|
| `recursive-binary` | Binary search on sorted dict | None | Fast |
| `iterative-binary` | Binary search on sorted dict | None | Fast |
| `recursive-trie` | Trie traversal | ~1s | Very fast |
| `iterative-trie` | Trie traversal | ~1s | Very fast |

- `findWords(connections, grid, dict, variant?)` — Find all words
- `findWordsTrace(connections, grid, dict, variant?)` — Find all words with step-by-step trace

### Generation

- `makeRandomGrid(size)` — Pure random grid
- `makeGoodRandomGrid(size, options, variant?)` — Genetic algorithm
- `makeGoodRandomGridTrace(size, options, variant?)` — Genetic algorithm with generation trace

### Scoring

- `scoreGrid(found, grid, options?)` — Score a grid (higher = better puzzle)
- `generateUsedCounts(words, size)` — Per-tile usage statistics

### Trie

- `makeTrie(dict)` — Build a trie from a sorted dictionary
- `dictToTrie(dict)` — Cached trie builder
- `trieLookup(trie, prefix)` — Find trie node for a prefix
- `trieHasWord(trie, word)` — Check if word exists

### Connections

- `buildConnections(size)` — Build adjacency list for NxN grid
- `connections4x4` — Pre-built 4x4 adjacency

## License

MIT
