import type { AdminActivity } from "@/api/activities";

export interface ScheduleBlock {
	activity: AdminActivity;
	weekday: string;
	startTime: string;
	endTime: string;
}

export interface ColumnAssignment {
	block: ScheduleBlock;
	column: number;
	totalColumns: number;
}

export function timeToMinutes(time: string): number {
	const parts = time.split(":").map(Number);
	return (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
}

export function minutesToTime(minutes: number): string {
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Assigns columns to overlapping schedule blocks so they render side by side.
 */
export function assignColumns(blocks: ScheduleBlock[]): ColumnAssignment[] {
	if (blocks.length === 0) return [];
	const sorted = [...blocks].sort(
		(a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime),
	);
	const assignments = placeBlocksInColumns(sorted);
	return normalizeClusters(assignments);
}

function placeBlocksInColumns(sorted: ScheduleBlock[]): { block: ScheduleBlock; column: number }[] {
	const assignments: { block: ScheduleBlock; column: number }[] = [];
	const columnEnds: number[] = [];
	for (const block of sorted) {
		const start = timeToMinutes(block.startTime);
		const col = columnEnds.findIndex((end) => end <= start);
		if (col !== -1) {
			columnEnds[col] = timeToMinutes(block.endTime);
			assignments.push({ block, column: col });
		} else {
			columnEnds.push(timeToMinutes(block.endTime));
			assignments.push({ block, column: columnEnds.length - 1 });
		}
	}
	return assignments;
}

function normalizeClusters(
	assignments: { block: ScheduleBlock; column: number }[],
): ColumnAssignment[] {
	const result: ColumnAssignment[] = [];
	const used = new Array(assignments.length).fill(false);
	for (let i = 0; i < assignments.length; i++) {
		if (used[i]) continue;
		const cluster = buildCluster(assignments, used, i);
		// biome-ignore lint/style/noNonNullAssertion: cluster indices from assignments array
		const totalColumns = Math.max(...cluster.map((idx) => assignments[idx]!.column)) + 1;
		for (const idx of cluster) {
			// biome-ignore lint/style/noNonNullAssertion: cluster indices from assignments array
			const a = assignments[idx]!;
			result.push({ block: a.block, column: a.column, totalColumns });
		}
	}
	return result;
}

function buildCluster(
	assignments: { block: ScheduleBlock; column: number }[],
	used: boolean[],
	startIdx: number,
): number[] {
	const cluster: number[] = [startIdx];
	used[startIdx] = true;
	// biome-ignore lint/style/noNonNullAssertion: index guaranteed within bounds
	let clusterEnd = timeToMinutes(assignments[startIdx]!.block.endTime);
	for (let j = startIdx + 1; j < assignments.length; j++) {
		if (used[j]) continue;
		// biome-ignore lint/style/noNonNullAssertion: index guaranteed within bounds
		const jAssignment = assignments[j]!;
		const jStart = timeToMinutes(jAssignment.block.startTime);
		if (jStart < clusterEnd) {
			cluster.push(j);
			used[j] = true;
			const jEnd = timeToMinutes(jAssignment.block.endTime);
			if (jEnd > clusterEnd) clusterEnd = jEnd;
		}
	}
	return cluster;
}
