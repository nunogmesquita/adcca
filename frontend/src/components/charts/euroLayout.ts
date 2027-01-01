import type { XYLayout } from "./XYChart";

/** How the charts of euros over time are laid out. */
export const EURO_LAYOUT: XYLayout = {
	room: { top: 5, right: 20, left: 70 },
	grid: "dashed",
	formatTick: (value) => `${value}€`,
	className: "h-52 pb-[5px]",
};
