/**
 * Grid adjacency: computes which tiles are adjacent to each other.
 *
 * In a word grid (like Boggle or Squares), letters can connect in all 8
 * directions: horizontal, vertical, and diagonal.
 */

import type { Connections } from "./types.js";

/**
 * Build the adjacency list for an NxN grid.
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

/** Pre-built connections for a standard 4x4 grid. */
export const connections4x4: Connections = buildConnections(4);
