import { h, render } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import {
	buildConnections,
	buildHexConnections,
	type Connections,
	type Dictionary,
} from "@word-finder/core";
import { traceSearch, type TracedVariant } from "./traced-search.js";
import { traceGenerate, type GenerationTrace, type GenerationEvent } from "./traced-generate.js";
import type { TraceEvent } from "./trace-site.js";
import css from "./ui/style.css";

// ============================================================================
// Sample data
// ============================================================================

const SAMPLE_DICT: Dictionary = [
	"at", "bat", "bar", "cab", "cat", "car", "card", "do", "dog", "go",
	"or", "rat", "tar", "art", "arc", "cod", "dar", "oar", "act", "oat",
	"tab", "boat", "coat", "cart", "dart", "tard", "road", "roar", "door",
].sort();

const SAMPLE_GRID = "cabdognratcharxx";
const GRID_SIZE = 4;

type BoardShape = "square" | "hex";
type Mode = "search" | "generate";

const VARIANTS: { id: TracedVariant; label: string; description: string }[] = [
	{ id: "recursive-binary", label: "Recursive + Binary", description: "DFS with call stack, binary search on sorted dictionary" },
	{ id: "iterative-binary", label: "Iterative + Binary", description: "DFS with explicit stack, binary search on sorted dictionary" },
	{ id: "recursive-trie", label: "Recursive + Trie", description: "DFS with call stack, trie prefix tree traversal" },
	{ id: "iterative-trie", label: "Iterative + Trie", description: "DFS with explicit stack, trie prefix tree traversal" },
];

// ============================================================================
// Hex geometry helpers (pointy-top, odd-r offset)
// ============================================================================

const HEX_SIZE = 30; // center to corner
const HEX_W = Math.sqrt(3) * HEX_SIZE; // ≈ 51.96
const HEX_H = 2 * HEX_SIZE; // 60
const HEX_ROW_H = 1.5 * HEX_SIZE; // 45

function hexCenter(index: number, cols: number): { x: number; y: number } {
	const col = index % cols;
	const row = Math.floor(index / cols);
	const offsetX = row % 2 === 1 ? HEX_W / 2 : 0;
	return {
		x: col * HEX_W + offsetX + HEX_W / 2,
		y: row * HEX_ROW_H + HEX_SIZE,
	};
}

function hexPoints(cx: number, cy: number, size: number): string {
	const pts: string[] = [];
	for (let k = 0; k < 6; k++) {
		const angle = ((60 * k - 30) * Math.PI) / 180;
		pts.push(`${(cx + size * Math.cos(angle)).toFixed(1)},${(cy + size * Math.sin(angle)).toFixed(1)}`);
	}
	return pts.join(" ");
}

function hexGridDims(rows: number, cols: number): { width: number; height: number } {
	return {
		width: cols * HEX_W + HEX_W / 2,
		height: (rows - 1) * HEX_ROW_H + HEX_H,
	};
}

// ============================================================================
// Hex grid view (SVG-based)
// ============================================================================

function HexGridView({
	grid,
	currentPath,
	currentTile,
	cols,
}: {
	grid: string;
	currentPath: number[];
	currentTile: number;
	cols: number;
}) {
	const rows = Math.ceil(grid.length / cols);
	const { width, height } = hexGridDims(rows, cols);

	const hexes = [];
	for (let i = 0; i < grid.length; i++) {
		const { x, y } = hexCenter(i, cols);
		const inPath = currentPath.includes(i);
		const isCurrent = i === currentTile;
		const pathIndex = currentPath.indexOf(i);

		hexes.push(
			<g key={i}>
				<polygon
					points={hexPoints(x, y, HEX_SIZE - 1)}
					class={`hex-cell ${inPath ? "in-path" : ""} ${isCurrent ? "current" : ""}`}
				/>
				<text x={x} y={y} class="hex-letter" text-anchor="middle" dominant-baseline="central">
					{grid[i] || "·"}
				</text>
				{pathIndex >= 0 && (
					<text x={x + HEX_SIZE * 0.5} y={y - HEX_SIZE * 0.5} class="hex-path-order" text-anchor="middle" dominant-baseline="central">
						{pathIndex + 1}
					</text>
				)}
			</g>,
		);
	}

	// Path lines between hex centers
	const lines = [];
	for (let i = 1; i < currentPath.length; i++) {
		const from = hexCenter(currentPath[i - 1], cols);
		const to = hexCenter(currentPath[i], cols);
		lines.push(
			<line
				key={`${currentPath[i - 1]}-${currentPath[i]}`}
				x1={from.x}
				y1={from.y}
				x2={to.x}
				y2={to.y}
				class="hex-path-line"
			/>,
		);
	}

	return (
		<svg class="hex-grid-svg" viewBox={`0 0 ${width} ${height}`} style={{ width, height }}>
			{lines}
			{hexes}
		</svg>
	);
}

// ============================================================================
// Hex mini grid (for generation view)
// ============================================================================

function HexMiniGrid({
	grid,
	highlightTile,
	cols,
}: {
	grid: string;
	highlightTile?: number;
	cols: number;
}) {
	const MINI_HEX_SIZE = 10;
	const MINI_HEX_W = Math.sqrt(3) * MINI_HEX_SIZE;
	const MINI_HEX_ROW_H = 1.5 * MINI_HEX_SIZE;
	const rows = Math.ceil(grid.length / cols);
	const width = cols * MINI_HEX_W + MINI_HEX_W / 2;
	const height = (rows - 1) * MINI_HEX_ROW_H + 2 * MINI_HEX_SIZE;

	function miniCenter(index: number): { x: number; y: number } {
		const col = index % cols;
		const row = Math.floor(index / cols);
		const offsetX = row % 2 === 1 ? MINI_HEX_W / 2 : 0;
		return {
			x: col * MINI_HEX_W + offsetX + MINI_HEX_W / 2,
			y: row * MINI_HEX_ROW_H + MINI_HEX_SIZE,
		};
	}

	function miniPoints(cx: number, cy: number): string {
		const pts: string[] = [];
		for (let k = 0; k < 6; k++) {
			const angle = ((60 * k - 30) * Math.PI) / 180;
			pts.push(`${(cx + MINI_HEX_SIZE * Math.cos(angle)).toFixed(1)},${(cy + MINI_HEX_SIZE * Math.sin(angle)).toFixed(1)}`);
		}
		return pts.join(" ");
	}

	const hexes = [];
	for (let i = 0; i < grid.length; i++) {
		const { x, y } = miniCenter(i);
		hexes.push(
			<g key={i}>
				<polygon
					points={miniPoints(x, y)}
					class={`hex-mini-cell ${i === highlightTile ? "highlight" : ""}`}
				/>
				<text x={x} y={y} class="hex-mini-letter" text-anchor="middle" dominant-baseline="central">
					{grid[i] || "·"}
				</text>
			</g>,
		);
	}

	return (
		<svg class="hex-mini-svg" viewBox={`0 0 ${width} ${height}`} style={{ width, height }}>
			{hexes}
		</svg>
	);
}

// ============================================================================
// Mini grid — compact square grid for generation view
// ============================================================================

function MiniGrid({
	grid,
	highlightTile,
	score,
	isBest,
	shape,
}: {
	grid: string;
	highlightTile?: number;
	score?: number;
	isBest?: boolean;
	shape: BoardShape;
}) {
	if (shape === "hex") {
		return (
			<div class={`mini-grid-wrapper ${isBest ? "best" : ""}`}>
				<HexMiniGrid grid={grid} highlightTile={highlightTile} cols={GRID_SIZE} />
				{score !== undefined && <span class="mini-score">{score.toFixed(1)}</span>}
			</div>
		);
	}

	const cells = [];
	for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
		const row = Math.floor(i / GRID_SIZE);
		const col = i % GRID_SIZE;
		cells.push(
			<div
				key={i}
				class={`mini-cell ${i === highlightTile ? "highlight" : ""}`}
				style={{ gridRow: row + 1, gridColumn: col + 1 }}
			>
				{grid[i] || "·"}
			</div>,
		);
	}

	return (
		<div class={`mini-grid-wrapper ${isBest ? "best" : ""}`}>
			<div
				class="mini-grid"
				style={{
					gridTemplateColumns: `repeat(${GRID_SIZE}, 24px)`,
					gridTemplateRows: `repeat(${GRID_SIZE}, 24px)`,
				}}
			>
				{cells}
			</div>
			{score !== undefined && <span class="mini-score">{score.toFixed(1)}</span>}
		</div>
	);
}

// ============================================================================
// Square grid view (full size, for search mode)
// ============================================================================

function SquareGridView({
	grid,
	currentPath,
	currentTile,
}: {
	grid: string;
	currentPath: number[];
	currentTile: number;
}) {
	const cells = [];
	for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
		const row = Math.floor(i / GRID_SIZE);
		const col = i % GRID_SIZE;
		const inPath = currentPath.includes(i);
		const isCurrent = i === currentTile;
		const pathIndex = currentPath.indexOf(i);

		cells.push(
			<div
				key={i}
				class={`grid-cell ${inPath ? "in-path" : ""} ${isCurrent ? "current" : ""}`}
				style={{ gridRow: row + 1, gridColumn: col + 1 }}
			>
				<span class="letter">{grid[i] || "·"}</span>
				{pathIndex >= 0 && <span class="path-order">{pathIndex + 1}</span>}
			</div>,
		);
	}

	const lines = [];
	for (let i = 1; i < currentPath.length; i++) {
		const from = currentPath[i - 1];
		const to = currentPath[i];
		const x1 = (from % GRID_SIZE) * 80 + 40;
		const y1 = Math.floor(from / GRID_SIZE) * 80 + 40;
		const x2 = (to % GRID_SIZE) * 80 + 40;
		const y2 = Math.floor(to / GRID_SIZE) * 80 + 40;
		lines.push(
			<line key={`${from}-${to}`} x1={x1} y1={y1} x2={x2} y2={y2} class="path-line" />,
		);
	}

	return (
		<div class="grid-container">
			<svg class="path-overlay" viewBox={`0 0 ${GRID_SIZE * 80} ${GRID_SIZE * 80}`}>
				{lines}
			</svg>
			<div
				class="grid"
				style={{
					gridTemplateColumns: `repeat(${GRID_SIZE}, 80px)`,
					gridTemplateRows: `repeat(${GRID_SIZE}, 80px)`,
				}}
			>
				{cells}
			</div>
		</div>
	);
}

// ============================================================================
// Board view — dispatches on shape
// ============================================================================

function BoardView({
	grid,
	currentPath,
	currentTile,
	shape,
}: {
	grid: string;
	currentPath: number[];
	currentTile: number;
	shape: BoardShape;
}) {
	if (shape === "hex") {
		return (
			<HexGridView
				grid={grid}
				currentPath={currentPath}
				currentTile={currentTile}
				cols={GRID_SIZE}
			/>
		);
	}
	return (
		<SquareGridView
			grid={grid}
			currentPath={currentPath}
			currentTile={currentTile}
		/>
	);
}

// ============================================================================
// Search depth indicator
// ============================================================================

function SearchDepth({
	prefix,
	dictRange,
	dictSize,
}: {
	prefix: string;
	dictRange: [number, number] | undefined;
	dictSize: number;
}) {
	const depth = prefix.length;
	const remaining = dictRange ? dictRange[1] - dictRange[0] + 1 : dictSize;
	const reduction = dictSize > 0 ? (remaining / dictSize) * 100 : 100;

	const layers = [];
	for (let d = 0; d <= depth; d++) {
		const layerPrefix = prefix.slice(0, d);
		layers.push(
			<div key={d} class={`depth-layer ${d === depth ? "current" : ""}`}>
				<span class="depth-num">{d}</span>
				<span class="depth-prefix">"{layerPrefix}"</span>
				{d === depth && dictRange && (
					<span class="depth-count">{remaining.toLocaleString()} words</span>
				)}
			</div>,
		);
	}

	return (
		<div class="search-depth">
			<div class="depth-header">
				Depth {depth} {depth === 1 ? "layer" : "layers"} deep
				{dictRange && <span class="depth-reduction"> · {reduction.toFixed(1)}% of dict</span>}
			</div>
			<div class="depth-layers">{layers}</div>
		</div>
	);
}

// ============================================================================
// Dictionary view — stable height, all words shown
// ============================================================================

function DictView({
	dict,
	range,
	prefix,
}: {
	dict: Dictionary;
	range: [number, number] | undefined;
	prefix: string;
}) {
	const [min, max] = range ?? [0, dict.length - 1];
	const matchCount = range ? max - min + 1 : dict.length;

	const WINDOW_SIZE = 30;
	const center = range ? Math.floor((min + max) / 2) : 0;
	const start = Math.max(0, Math.min(center - Math.floor(WINDOW_SIZE / 2), dict.length - WINDOW_SIZE));
	const end = Math.min(dict.length, start + WINDOW_SIZE);

	const items = [];
	for (let i = start; i < end; i++) {
		const inRange = i >= min && i <= max;
		const isMatch = prefix.length > 0 && dict[i].startsWith(prefix);
		items.push(
			<div key={i} class={`dict-item ${inRange ? "in-range" : "out-range"} ${isMatch ? "match" : ""}`}>
				<span class="dict-word">{dict[i]}</span>
			</div>,
		);
	}

	return (
		<div class="dict-view">
			<div class="dict-header">
				{range ? (
					<>
						{matchCount.toLocaleString()} of {dict.length.toLocaleString()} words match
						{prefix && <span class="dict-prefix"> "{prefix}"</span>}
					</>
				) : (
					<>Trie traversal — {dict.length.toLocaleString()} words</>
				)}
			</div>
			<div class="dict-list">{items}</div>
		</div>
	);
}

// ============================================================================
// Event log view
// ============================================================================

function EventLog({ events, currentSeq }: { events: TraceEvent[]; currentSeq: number }) {
	const visible = events.slice(Math.max(0, currentSeq - 3), currentSeq + 1);

	return (
		<div class="event-log">
			{visible.map((e) => (
				<div key={e.seq} class={`event ${e.action} ${e.seq === currentSeq ? "active" : ""}`}>
					<span class="event-action">{e.action}</span>
					<span class="event-prefix">"{e.prefix}"</span>
					{e.word && <span class="event-word">→ {e.word}</span>}
				</div>
			))}
		</div>
	);
}

// ============================================================================
// Fitness chart
// ============================================================================

function FitnessChart({
	generations,
	currentGen,
}: {
	generations: GenerationEvent[];
	currentGen: number;
}) {
	if (generations.length === 0) return null;

	const W = 200;
	const H = 60;
	const scores = generations.map((g) => g.bestScore);
	const maxScore = Math.max(...scores, 1);
	const minScore = Math.min(...scores, 0);
	const range = maxScore - minScore || 1;

	const points = scores
		.map((s, i) => {
			const x = (i / (scores.length - 1 || 1)) * W;
			const y = H - ((s - minScore) / range) * H;
			return `${x},${y}`;
		})
		.join(" ");

	const currentX = (currentGen / (scores.length - 1 || 1)) * W;
	const currentY = H - ((scores[currentGen] - minScore) / range) * H;

	return (
		<div class="fitness-chart">
			<div class="fitness-label">
				Best: {scores[currentGen]?.toFixed(1) ?? "—"}
				<span class="fitness-range"> ({minScore.toFixed(1)}–{maxScore.toFixed(1)})</span>
			</div>
			<svg viewBox={`0 0 ${W} ${H}`} class="fitness-svg">
				<polyline points={points} class="fitness-line" />
				<circle cx={currentX} cy={currentY} r={3} class="fitness-dot" />
			</svg>
		</div>
	);
}

// ============================================================================
// Generation view
// ============================================================================

function GenerationView({
	trace,
	currentGen,
	shape,
}: {
	trace: GenerationTrace;
	currentGen: number;
	shape: BoardShape;
}) {
	const gen = trace.generations[currentGen];
	if (!gen) return <div class="gen-empty">No generation data</div>;

	const prevGen = currentGen > 0 ? trace.generations[currentGen - 1] : null;

	return (
		<div class="generation-view">
			<div class="gen-header">
				<span class="gen-number">Generation {currentGen + 1} / {trace.generations.length}</span>
				<span class="gen-stats">
					Best: <strong>{gen.bestScore.toFixed(1)}</strong>
					{" · "}Avg: {gen.avgScore.toFixed(1)}
					{prevGen && (
						<span class={gen.bestScore > prevGen.bestScore ? "gen-up" : gen.bestScore < prevGen.bestScore ? "gen-down" : ""}>
							{" "}({gen.bestScore > prevGen.bestScore ? "+" : ""}
							{(gen.bestScore - prevGen.bestScore).toFixed(1)})
						</span>
					)}
				</span>
			</div>

			<FitnessChart generations={trace.generations} currentGen={currentGen} />

			<div class="gen-boards">
				{gen.boards.map((board, i) => {
					const mutation = gen.mutations.find((m) => m.childGrid === board.grid);
					return (
						<div key={board.grid} class={`gen-board ${i === 0 ? "best" : ""}`}>
							<MiniGrid
								grid={board.grid}
								score={board.score}
								isBest={i === 0}
								highlightTile={mutation?.tileIndex}
								shape={shape}
							/>
							<div class="gen-board-info">
								<span class="gen-word-count">{board.wordCount} words</span>
								{mutation && (
									<span class="gen-mutation">
										t{mutation.tileIndex}:{mutation.oldChar}→{mutation.newChar}
									</span>
								)}
							</div>
						</div>
					);
				})}
			</div>

			{gen.mutations.length > 0 && (
				<div class="gen-mutations">
					<div class="gen-mutations-header">Mutations this generation:</div>
					{gen.mutations.map((m, i) => (
						<div key={i} class="gen-mutation-row">
							<MiniGrid grid={m.parentGrid} highlightTile={m.tileIndex} shape={shape} />
							<span class="gen-mutation-arrow">→</span>
							<MiniGrid grid={m.childGrid} highlightTile={m.tileIndex} shape={shape} />
							<span class="gen-mutation-detail">
								t{m.tileIndex} ({m.oldChar}→{m.newChar})
								<span class="gen-mutation-reason">
									{" "}
									{m.tileUsage === 0 ? "unused" : `used ${m.tileUsage}×`}, w={m.tileWeight.toFixed(1)}
								</span>
							</span>
						</div>
					))}
				</div>
			)}
		</div>
	);
}

// ============================================================================
// Controls
// ============================================================================

function Controls({
	currentSeq,
	totalSteps,
	playing,
	speed,
	onSeek,
	onPlayPause,
	onSpeedChange,
	label,
}: {
	currentSeq: number;
	totalSteps: number;
	playing: boolean;
	speed: number;
	onSeek: (seq: number) => void;
	onPlayPause: () => void;
	onSpeedChange: (speed: number) => void;
	label?: string;
}) {
	return (
		<div class="controls">
			<button onClick={() => onSeek(0)} disabled={currentSeq === 0}>⏮</button>
			<button onClick={() => onSeek(currentSeq - 1)} disabled={currentSeq === 0}>◀</button>
			<button onClick={onPlayPause} class="play-button">{playing ? "⏸" : "▶"}</button>
			<button onClick={() => onSeek(currentSeq + 1)} disabled={currentSeq >= totalSteps - 1}>▶</button>
			<button onClick={() => onSeek(totalSteps - 1)} disabled={currentSeq >= totalSteps - 1}>⏭</button>
			<input
				type="range"
				min={0}
				max={totalSteps - 1}
				value={currentSeq}
				onInput={(e) => onSeek(Number((e.target as HTMLInputElement).value))}
				class="seek-bar"
			/>
			<span class="step-counter">
				{label ? `${label} ` : ""}{currentSeq + 1} / {totalSteps}
			</span>
			<select value={speed} onChange={(e) => onSpeedChange(Number((e.target as HTMLSelectElement).value))}>
				<option value={500}>0.5×</option>
				<option value={200}>1×</option>
				<option value={100}>2×</option>
				<option value={50}>4×</option>
				<option value={16}>8×</option>
			</select>
		</div>
	);
}

// ============================================================================
// Shape toggle
// ============================================================================

function ShapeToggle({
	shape,
	onChange,
}: {
	shape: BoardShape;
	onChange: (shape: BoardShape) => void;
}) {
	return (
		<div class="shape-toggle">
			<button class={shape === "square" ? "active" : ""} onClick={() => onChange("square")}>
				⬛ Square <span class="shape-hint">8-way</span>
			</button>
			<button class={shape === "hex" ? "active" : ""} onClick={() => onChange("hex")}>
				⬡ Hex <span class="shape-hint">6-way</span>
			</button>
		</div>
	);
}

// ============================================================================
// Search mode panel
// ============================================================================

function SearchMode() {
	const [variant, setVariant] = useState<TracedVariant>("iterative-binary");
	const [shape, setShape] = useState<BoardShape>("square");
	const [currentSeq, setCurrentSeq] = useState(0);
	const [playing, setPlaying] = useState(false);
	const [speed, setSpeed] = useState(200);

	const connections = useMemo<Connections>(
		() => shape === "hex" ? buildHexConnections(GRID_SIZE, GRID_SIZE) : buildConnections(GRID_SIZE),
		[shape],
	);

	const events = useMemo(
		() => traceSearch(variant, connections, SAMPLE_GRID, SAMPLE_DICT),
		[variant, connections],
	);

	const currentEvent = events[currentSeq] ?? events[0];
	const totalSteps = events.length;

	useEffect(() => {
		if (!playing) return;
		if (currentSeq >= totalSteps - 1) {
			setPlaying(false);
			return;
		}
		const timer = setTimeout(() => setCurrentSeq((s) => s + 1), speed);
		return () => clearTimeout(timer);
	}, [playing, currentSeq, totalSteps, speed]);

	useEffect(() => {
		setCurrentSeq(0);
		setPlaying(false);
	}, [variant, shape]);

	const handlePlayPause = () => {
		if (currentSeq >= totalSteps - 1) setCurrentSeq(0);
		setPlaying((p) => !p);
	};

	const currentVariant = VARIANTS.find((v) => v.id === variant)!;
	const foundWords = useMemo(() => {
		const words = new Set<string>();
		for (let i = 0; i <= currentSeq; i++) {
			if (events[i]?.action === "found-word" && events[i].word) {
				words.add(events[i].word!);
			}
		}
		return Array.from(words);
	}, [events, currentSeq]);

	return (
		<>
			<div class="mode-bar">
				<p class="subtitle">{currentVariant.description}</p>
				<ShapeToggle shape={shape} onChange={setShape} />
			</div>

			<div class="variant-picker">
				{VARIANTS.map((v) => (
					<button key={v.id} class={variant === v.id ? "active" : ""} onClick={() => setVariant(v.id)}>
						{v.label}
					</button>
				))}
			</div>

			<div class="main-area">
				<div class="left-panel">
					<BoardView
						grid={SAMPLE_GRID}
						currentPath={currentEvent?.path ?? []}
						currentTile={currentEvent?.tile ?? -1}
						shape={shape}
					/>
					<div class="current-state">
						<div class="state-item">
							<span class="label">Action:</span>
							<span class={`value action-${currentEvent?.action}`}>{currentEvent?.action ?? "—"}</span>
						</div>
						<div class="state-item">
							<span class="label">Prefix:</span>
							<span class="value">"{currentEvent?.prefix ?? ""}"</span>
						</div>
					</div>
				</div>

				<div class="right-panel">
					<SearchDepth
						prefix={currentEvent?.prefix ?? ""}
						dictRange={currentEvent?.dictRange}
						dictSize={SAMPLE_DICT.length}
					/>
					<EventLog events={events} currentSeq={currentSeq} />
					{foundWords.length > 0 && (
						<div class="found-words">
							<strong>Found:</strong> {foundWords.join(", ")}
						</div>
					)}
				</div>
			</div>

			<DictView dict={SAMPLE_DICT} range={currentEvent?.dictRange} prefix={currentEvent?.prefix ?? ""} />

			<Controls
				currentSeq={currentSeq}
				totalSteps={totalSteps}
				playing={playing}
				speed={speed}
				onSeek={setCurrentSeq}
				onPlayPause={handlePlayPause}
				onSpeedChange={setSpeed}
			/>
		</>
	);
}

// ============================================================================
// Generate mode panel
// ============================================================================

function GenerateMode() {
	const [shape, setShape] = useState<BoardShape>("square");
	const [currentGen, setCurrentGen] = useState(0);
	const [playing, setPlaying] = useState(false);
	const [speed, setSpeed] = useState(500);
	const [runId, setRunId] = useState(0);

	const connections = useMemo<Connections>(
		() => shape === "hex" ? buildHexConnections(GRID_SIZE, GRID_SIZE) : buildConnections(GRID_SIZE),
		[shape],
	);

	const trace = useMemo(
		() =>
			traceGenerate({
				connections,
				dict: SAMPLE_DICT,
				size: GRID_SIZE * GRID_SIZE,
				childCount: 4,
				iterationCount: 24,
				birthCount: 1,
			}),
		[connections, runId],
	);

	const totalGens = trace.generations.length;

	useEffect(() => {
		if (!playing) return;
		if (currentGen >= totalGens - 1) {
			setPlaying(false);
			return;
		}
		const timer = setTimeout(() => setCurrentGen((g) => g + 1), speed);
		return () => clearTimeout(timer);
	}, [playing, currentGen, totalGens, speed]);

	useEffect(() => {
		setCurrentGen(0);
		setPlaying(false);
	}, [shape]);

	const handlePlayPause = () => {
		if (currentGen >= totalGens - 1) setCurrentGen(0);
		setPlaying((p) => !p);
	};

	const handleRegenerate = () => {
		setCurrentGen(0);
		setPlaying(false);
		setRunId((id) => id + 1);
	};

	return (
		<>
			<div class="mode-bar">
				<p class="subtitle">
					Genetic algorithm: mutate tiles weighted by usage, keep the best boards.
				</p>
				<ShapeToggle shape={shape} onChange={setShape} />
			</div>

			<div class="gen-toolbar">
				<button onClick={handleRegenerate} class="regenerate-btn">🎲 New run</button>
				<span class="gen-summary">
					Final best: <strong>{trace.bestScore.toFixed(1)}</strong>
					{" · "}{trace.totalSearches} searches
				</span>
			</div>

			<GenerationView trace={trace} currentGen={currentGen} shape={shape} />

			<Controls
				currentSeq={currentGen}
				totalSteps={totalGens}
				playing={playing}
				speed={speed}
				onSeek={setCurrentGen}
				onPlayPause={handlePlayPause}
				onSpeedChange={setSpeed}
				label="Gen"
			/>
		</>
	);
}

// ============================================================================
// Main App
// ============================================================================

function App() {
	const [mode, setMode] = useState<Mode>("search");

	return (
		<div class="app">
			<style>{css}</style>
			<header>
				<h2>Word Grid Algorithms</h2>
			</header>

			<div class="mode-toggle">
				<button class={mode === "search" ? "active" : ""} onClick={() => setMode("search")}>
					🔍 Word Search
				</button>
				<button class={mode === "generate" ? "active" : ""} onClick={() => setMode("generate")}>
					🧬 Board Generation
				</button>
			</div>

			{mode === "search" ? <SearchMode /> : <GenerateMode />}
		</div>
	);
}

// ============================================================================
// Custom element registration
// ============================================================================

class WordFinderViz extends HTMLElement {
	private mount: HTMLDivElement | undefined;

	connectedCallback() {
		const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
		root.replaceChildren();
		this.mount = document.createElement("div");
		root.append(this.mount);
		render(h(App, {}), this.mount);
	}

	disconnectedCallback() {
		if (this.mount) render(null, this.mount);
	}
}

if (!customElements.get("word-finder-viz")) {
	customElements.define("word-finder-viz", WordFinderViz);
}
