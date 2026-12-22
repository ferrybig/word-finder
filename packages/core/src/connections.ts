/**
 * Grid adjacency: computes which tiles are adjacent to each other.
 *
 * The search algorithms only depend on this adjacency list — they don't
 * care about the board's geometry. Square grids use 8-way adjacency,
 * hexagonal grids use 6-way. The algorithms work identically for both.
 */

import type { Connections } from "./types.js";

/**
 * Build the adjacency list for an NxN square grid (8-way).
 *
 * @param size - The grid dimension (e.g. 4 for a 4x4 grid)
 * @returns connections[i] lists all tile indices adjacent to tile i
 */
export function buildConnections(size: number): Connections {
	const connections: Connections = [];
	const total = size * size;

	for (let i = 0; i < total; i++) {
		connections[i] = [];
		const col = i % size;
		const row = Math.floor(i / size);

		// Left
		if (col > 0) connections[i].push(i - 1);
		// Right
		if (col < size - 1) connections[i].push(i + 1);
		// Up
		if (row > 0) connections[i].push(i - size);
		// Down
		if (row < size - 1) connections[i].push(i + size);
		// Up-left
		if (col > 0 && row > 0) connections[i].push(i - size - 1);
		// Up-right
		if (col < size - 1 && row > 0) connections[i].push(i - size + 1);
		// Down-left
		if (col > 0 && row < size - 1) connections[i].push(i + size - 1);
		// Down-right
		if (col < size - 1 && row < size - 1) connections[i].push(i + size + 1);
	}

	return connections;
}

/**
 * Build the adjacency list for a hexagonal grid (6-way, odd-r offset).
 *
 * In odd-r offset coordinates, odd rows are shifted right by half a hex.
 * Each hex has up to 6 neighbors: E, W, NE, NW, SE, SW.
 *
 * @param rows - Number of rows
 * @param cols - Number of columns per row
 * @returns connections[i] lists all tile indices adjacent to tile i
 *
 * @example
 * // 4x4 hex grid — same tile count as square, different topology
 * const hex = buildHexConnections(4, 4);
 */
export function buildHexConnections(rows: number, cols: number): Connections {
	const connections: Connections = [];
	const total = rows * cols;

	for (let i = 0; i < total; i++) {
		connections[i] = [];
		const col = i % cols;
		const row = Math.floor(i / cols);
		const isOddRow = row % 2 === 1;

		// West and East (same row)
		if (col > 0) connections[i].push(i - 1);
		if (col < cols - 1) connections[i].push(i + 1);

		if (isOddRow) {
			// Odd row (shifted right): NE and NW are at col, col+1 in row above
			// SE and SW are at col, col+1 in row below
			if (row > 0) {
				connections[i].push(i - cols); // NW
				if (col < cols - 1) connections[i].push(i - cols + 1); // NE
			}
			if (row < rows - 1) {
				connections[i].push(i + cols); // SW
				if (col < cols - 1) connections[i].push(i + cols + 1); // SE
			}
		} else {
			// Even row (shifted left): NE and NW are at col-1, col in row above
			// SE and SW are at col-1, col in row below
			if (row > 0) {
				if (col > 0) connections[i].push(i - cols - 1); // NW
				connections[i].push(i - cols); // NE
			}
			if (row < rows - 1) {
				if (col > 0) connections[i].push(i + cols - 1); // SW
				connections[i].push(i + cols); // SE
			}
		}
	}

	return connections;
}

/** Pre-built connections for a standard 4x4 square grid. */
export const connections4x4: Connections = buildConnections(4);

/** Pre-built connections for a 4x4 hexagonal grid. */
export const hexConnections4x4: Connections = buildHexConnections(4, 4);
