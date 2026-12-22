import { h, render } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import { buildConnections, type Dictionary } from "@word-finder/core";
import { traceSearch, type TracedVariant } from "./traced-search.js";
import type { TraceEvent } from "./trace-site.js";
import css from "./ui/style.css";

// ============================================================================
// Sample data
// ============================================================================

const SAMPLE_DICT: Dictionary = [
	"at", "bat", "bar", "cab", "cat", "car", "card", "do", "dog", "go",
	"or", "rat", "tar", "art", "arc", "cod", "cod", "dar", "oar",
].sort();

const SAMPLE_GRID = "cabdognratcharxx";

const VARIANTS: { id: TracedVariant; label: string; description: string }[] = [
	{
		id: "recursive-binary",
		label: "Recursive + Binary Search",
		description: "DFS with call stack, binary search on sorted dictionary",
	},
	{
		id: "iterative-binary",
		label: "Iterative + Binary Search",
		description: "DFS with explicit stack, binary search on sorted dictionary",
	},
	{
		id: "recursive-trie",
		label: "Recursive + Trie",
		description: "DFS with call stack, trie prefix tree traversal",
	},
	{
		id: "iterative-trie",
		label: "Iterative + Trie",
		description: "DFS with explicit stack, trie prefix tree traversal",
	},
];

// ============================================================================
// Grid view
// ============================================================================

const GRID_SIZE = 4;

function GridView({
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
				style={{
					gridRow: row + 1,
					gridColumn: col + 1,
				}}
			>
				<span class="letter">{grid[i] || "·"}</span>
				{pathIndex >= 0 && <span class="path-order">{pathIndex + 1}</span>}
			</div>,
		);
	}

	// Draw SVG lines connecting path tiles
	const lines = [];
	for (let i = 1; i < currentPath.length; i++) {
		const from = currentPath[i - 1];
		const to = currentPath[i];
		const x1 = (from % GRID_SIZE) * 80 + 40;
		const y1 = Math.floor(from / GRID_SIZE) * 80 + 40;
		const x2 = (to % GRID_SIZE) * 80 + 40;
		const y2 = Math.floor(to / GRID_SIZE) * 80 + 40;
		lines.push(
			<line
				key={`${from}-${to}`}
				x1={x1}
				y1={y1}
				x2={x2}
				y2={y2}
				class="path-line"
			/>,
		);
	}

	return (
		<div class="grid-container">
			<svg class="path-overlay" viewBox={`0 0 ${GRID_SIZE * 80} ${GRID_SIZE * 80}`}>
				{lines}
			</svg>
			<div class="grid" style={{
				gridTemplateColumns: `repeat(${GRID_SIZE}, 80px)`,
				gridTemplateRows: `repeat(${GRID_SIZE}, 80px)`,
			}}>
				{cells}
			</div>
		</div>
	);
}

// ============================================================================
// Search depth indicator — shows the "layers" of the search tree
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

	// Build the funnel: depth 0 → full dict, depth N → current range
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
				{dictRange && (
					<span class="depth-reduction">
						{" "}· {reduction.toFixed(1)}% of dictionary
					</span>
				)}
			</div>
			<div class="depth-layers">{layers}</div>
		</div>
	);
}

// ============================================================================
// Dictionary view — shows ALL words, grayed out when out of range.
// Stable height, less jumping. The "funnel" is visible as words gray out.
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

	// Show a window around the current range, but keep it stable.
	// Always show the same number of items to prevent height jumping.
	const WINDOW_SIZE = 30;
	const center = range ? Math.floor((min + max) / 2) : 0;
	const start = Math.max(0, Math.min(center - Math.floor(WINDOW_SIZE / 2), dict.length - WINDOW_SIZE));
	const end = Math.min(dict.length, start + WINDOW_SIZE);

	const items = [];
	for (let i = start; i < end; i++) {
		const inRange = i >= min && i <= max;
		const isMatch = prefix.length > 0 && dict[i].startsWith(prefix);
		items.push(
			<div
				key={i}
				class={`dict-item ${inRange ? "in-range" : "out-range"} ${isMatch ? "match" : ""}`}
			>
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

function EventLog({
	events,
	currentSeq,
}: {
	events: TraceEvent[];
	currentSeq: number;
}) {
	const visible = events.slice(Math.max(0, currentSeq - 3), currentSeq + 1);

	return (
		<div class="event-log">
			{visible.map((e) => (
				<div
					key={e.seq}
					class={`event ${e.action} ${e.seq === currentSeq ? "active" : ""}`}
				>
					<span class="event-action">{e.action}</span>
					<span class="event-prefix">"{e.prefix}"</span>
					{e.word && <span class="event-word">→ {e.word}</span>}
					{e.detail && <span class="event-detail">{e.detail}</span>}
				</div>
			))}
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
}: {
	currentSeq: number;
	totalSteps: number;
	playing: boolean;
	speed: number;
	onSeek: (seq: number) => void;
	onPlayPause: () => void;
	onSpeedChange: (speed: number) => void;
}) {
	return (
		<div class="controls">
			<button onClick={() => onSeek(0)} disabled={currentSeq === 0}>
				⏮
			</button>
			<button onClick={() => onSeek(currentSeq - 1)} disabled={currentSeq === 0}>
				◀
			</button>
			<button onClick={onPlayPause} class="play-button">
				{playing ? "⏸" : "▶"}
			</button>
			<button
				onClick={() => onSeek(currentSeq + 1)}
				disabled={currentSeq >= totalSteps - 1}
			>
				▶
			</button>
			<button
				onClick={() => onSeek(totalSteps - 1)}
				disabled={currentSeq >= totalSteps - 1}
			>
				⏭
			</button>
			<input
				type="range"
				min={0}
				max={totalSteps - 1}
				value={currentSeq}
				onInput={(e) => onSeek(Number((e.target as HTMLInputElement).value))}
				class="seek-bar"
			/>
			<span class="step-counter">
				{currentSeq + 1} / {totalSteps}
			</span>
			<select
				value={speed}
				onChange={(e) => onSpeedChange(Number((e.target as HTMLSelectElement).value))}
			>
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
// Main App
// ============================================================================

function App() {
	const [variant, setVariant] = useState<TracedVariant>("iterative-binary");
	const [currentSeq, setCurrentSeq] = useState(0);
	const [playing, setPlaying] = useState(false);
	const [speed, setSpeed] = useState(200);

	const connections = useMemo(() => buildConnections(GRID_SIZE), []);
	const events = useMemo(
		() => traceSearch(variant, connections, SAMPLE_GRID, SAMPLE_DICT),
		[variant, connections],
	);

	const currentEvent = events[currentSeq] ?? events[0];
	const totalSteps = events.length;

	// Auto-play
	useEffect(() => {
		if (!playing) return;
		if (currentSeq >= totalSteps - 1) {
			setPlaying(false);
			return;
		}
		const timer = setTimeout(() => setCurrentSeq((s) => s + 1), speed);
		return () => clearTimeout(timer);
	}, [playing, currentSeq, totalSteps, speed]);

	// Reset when variant changes
	useEffect(() => {
		setCurrentSeq(0);
		setPlaying(false);
	}, [variant]);

	const handlePlayPause = () => {
		if (currentSeq >= totalSteps - 1) {
			setCurrentSeq(0);
		}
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
		<div class="app">
			<style>{css}</style>
			<header>
				<h2>Word Search Algorithm Visualizer</h2>
				<p class="subtitle">{currentVariant.description}</p>
			</header>

			<div class="variant-picker">
				{VARIANTS.map((v) => (
					<button
						key={v.id}
						class={variant === v.id ? "active" : ""}
						onClick={() => setVariant(v.id)}
					>
						{v.label}
					</button>
				))}
			</div>

			<div class="main-area">
				<div class="left-panel">
					<GridView
						grid={SAMPLE_GRID}
						currentPath={currentEvent?.path ?? []}
						currentTile={currentEvent?.tile ?? -1}
					/>
					<div class="current-state">
						<div class="state-item">
							<span class="label">Action:</span>
							<span class={`value action-${currentEvent?.action}`}>
								{currentEvent?.action ?? "—"}
							</span>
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

			{/* Most volatile element at the bottom for a calmer screen */}
			<DictView
				dict={SAMPLE_DICT}
				range={currentEvent?.dictRange}
				prefix={currentEvent?.prefix ?? ""}
			/>

			<Controls
				currentSeq={currentSeq}
				totalSteps={totalSteps}
				playing={playing}
				speed={speed}
				onSeek={setCurrentSeq}
				onPlayPause={handlePlayPause}
				onSpeedChange={setSpeed}
			/>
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
