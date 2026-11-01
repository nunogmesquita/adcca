import type { A4Sheet } from "./a4Sheet";

/** An A4Sheet that only remembers what was written, so sheets can be tested without a PDF. */
export function testSheet(landscape = false): A4Sheet & { written: string[]; pages: number } {
	const written: string[] = [];
	const state = { written, pages: 1 };
	return Object.assign(state, {
		width: landscape ? 297 : 210,
		height: landscape ? 210 : 297,
		margin: 8.5,
		text: (value: string) => {
			written.push(value);
		},
		lines: (value: string) => value.split("\n"),
		textWidth: (value: string) => value.length,
		box: () => undefined,
		line: () => undefined,
		image: () => {
			written.push("[image]");
		},
		band: (team: string, title: string, detail: string) => {
			written.push(team, title, detail);
			return 24;
		},
		addPage: () => {
			state.pages += 1;
		},
		finish: (footer: string) => {
			written.push(footer);
		},
		blob: () => new Blob(),
	});
}
