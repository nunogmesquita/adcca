import type { TeamEventType } from "@/api/coachCalendar";
import { DARK_RED, INK, RED, WHITE } from "./a4Sheet";

export interface DayColor {
	readonly fill: string;
	readonly text: string;
}

export const KIND_COLORS: Readonly<Record<TeamEventType, DayColor>> = {
	TRAINING: { fill: "#fde3cf", text: INK },
	GAME: { fill: RED, text: WHITE },
	TOURNAMENT: { fill: DARK_RED, text: WHITE },
	PHYSICAL_TEST: { fill: "#c9efd6", text: "#14532d" },
	MEETING_ATHLETES: { fill: "#fdeeb0", text: "#713f12" },
	MEETING_PARENTS: { fill: "#fdeeb0", text: "#713f12" },
	RECOVERY: { fill: "#dbeafe", text: "#1e3a8a" },
	GAME_ANALYSIS: { fill: "#dbeafe", text: "#1e3a8a" },
	OTHER: { fill: "#dedee2", text: "#3f3f46" },
};

export const PAUSE_COLOR: DayColor = { fill: "#dedee2", text: "#3f3f46" };
export const EMPTY_COLOR: DayColor = { fill: "#f5f5f5", text: "#4a4a4a" };
export const WEEKEND_COLOR: DayColor = { fill: "#ececee", text: "#4a4a4a" };

/** Draws the colour key under a calendar and says where it ended. */
export function colorKey(
	sheet: {
		box: (
			x: number,
			y: number,
			w: number,
			h: number,
			fill?: string | null,
			stroke?: string,
		) => void;
		text: (v: string, x: number, y: number, s?: { size?: number; color?: string }) => void;
		textWidth: (v: string, s?: { size?: number }) => number;
	},
	items: readonly { label: string; color: DayColor }[],
	x: number,
	y: number,
): number {
	let left = x;
	for (const { label, color } of items) {
		sheet.box(left, y, 3.5, 3.5, color.fill, "#a1a1aa");
		sheet.text(label, left + 4.5, y + 0.2, { size: 9, color: "#4a4a4a" });
		left += 4.5 + sheet.textWidth(label, { size: 9 }) + 4;
	}
	return y + 5;
}
