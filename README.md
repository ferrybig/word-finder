# word-finder

Algorithms for finding words in letter grids (Boggle/Squares-style) and
generating high-quality puzzle boards. Supports both square (8-way) and
hexagonal (6-way) board topologies.

## Packages

### `@word-finder/core`

Zero-dependency TypeScript package with the core algorithms:

- **Word search** — 4 variants: recursive/iterative × binary-search/trie
- **Scoring** — evaluate how "good" a board is as a puzzle
- **Generation** — genetic algorithm that evolves better boards over generations
- **Connections** — adjacency lists for square and hexagonal grids

```ts
import { buildConnections, findWords, makeGoodRandomGrid } from "@word-finder/core";

const connections = buildConnections(4);
const dict = ["cat", "dog", "rat"]; // must be sorted
const grid = "cabdognratcharxx";   // 4×4 as flat string

const words = findWords(connections, grid, dict);
const goodBoard = makeGoodRandomGrid(16, { connections, dict });
```

See [`packages/core/README.md`](packages/core/README.md) for full API docs.

## Interactive visualization

An interactive step-through visualizer lives in the blog post:
[**Generating word puzzle boards**](https://www.ferrybig.nl/tech/generating-word-puzzle-boards).
It lets you watch each algorithm variant execute step by step, switch between
square and hexagonal boards, and watch the genetic algorithm evolve boards
over generations.

## Benchmarks

```sh
npm run build:core
npm run benchmark
```

Compares all 4 search variants on a 50,000-word dictionary. Typical results:
iterative+trie is fastest (~2ms), recursive+binary is slowest (~6ms).

## Project structure

```
packages/core/   @word-finder/core — the algorithms (publishable)
benchmarks/      Performance comparison of all 4 variants
src/             Original React app (v1, kept for reference)
```

## License

MIT
