import type { TeamEventType } from "@/api/coachCalendar";
import { DARK_RED, INK, NAVY, RED, WHITE } from "./a4Sheet";

export interface DayColor {
	readonly fill: string;
	readonly text: string;
}

/** The light theme's colours of each kind of day (EVENT_CLASSES in eventStyle). */
export const KIND_COLORS: Readonly<Record<TeamEventType, DayColor>> = {
	TRAINING: { fill: "#fde3cf", text: INK },
	GAME: { fill: RED, text: WHITE },
	TOURNAMENT: { fill: DARK_RED, text: WHITE },
	PHYSICAL_TEST: { fill: "#dcfce7", text: "#15803d" },
	MEETING_ATHLETES: { fill: "#fef3c7", text: "#b45309" },
	MEETING_PARENTS: { fill: "#fce7f3", text: "#9d174d" },
	RECOVERY: { fill: "#dbeafe", text: "#1d4ed8" },
	GAME_ANALYSIS: { fill: NAVY, text: WHITE },
	OTHER: { fill: "#ede9fe", text: "#5b21b6" },
};

export const PAUSE_COLOR: DayColor = { fill: "#f0f0f0", text: "#4a4a4a" };
export const HOLIDAY_COLOR: DayColor = { fill: INK, text: WHITE };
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
