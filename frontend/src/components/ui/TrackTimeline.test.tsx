import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TrackTimeline } from "./TrackTimeline";

afterEach(cleanup);

const tracks = [
	{ key: "a", title: "Campo", blocks: [{ title: "Ativar", minutes: 5 }] },
	{
		key: "b",
		title: "Guarda-redes",
		blocks: [
			{ title: "Figuras", minutes: 4 },
			{ title: "Oposição", text: "Com a equipa", minutes: 6, highlighted: true },
		],
	},
];

describe("TrackTimeline", () => {
	it("shows each track with its timed blocks", () => {
		render(<TrackTimeline label="Aquecimento" tracks={tracks} />);
		// The phone list and the larger-screen grid are both in the page; CSS shows one.
		expect(screen.getAllByRole("heading", { name: "Guarda-redes" })).toHaveLength(2);
		expect(screen.getAllByText("Oposição, 6 min")).toHaveLength(2);
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("says which block was picked", async () => {
		const onSelect = vi.fn();
		render(<TrackTimeline label="Aquecimento" tracks={tracks} onSelect={onSelect} />);
		await userEvent.click(screen.getAllByRole("button", { name: /Oposição/ })[1] as HTMLElement);
		expect(onSelect).toHaveBeenCalledWith("b", 1);
	});
});

describe("placeBlocks", () => {
	it("draws a block both tracks share at the same minute once, across them", async () => {
		const { placeBlocks } = await import("./TrackTimeline");
		const placed = placeBlocks([
			{
				key: "a",
				title: "Campo",
				blocks: [
					{ title: "Ativar", minutes: 4 },
					{ title: "Oposição", minutes: 5, highlighted: true },
				],
			},
			{
				key: "b",
				title: "GR",
				blocks: [
					{ title: "Figuras", minutes: 4 },
					{ title: "Oposição", minutes: 5, highlighted: true },
				],
			},
		]);
		expect(placed.filter((p) => p.wide)).toEqual([
			expect.objectContaining({ track: 0, index: 1, start: 4, end: 9 }),
		]);
		expect(placed).toHaveLength(3);
	});

	it("keeps shared blocks that do not line up on their own track", async () => {
		const { placeBlocks } = await import("./TrackTimeline");
		const placed = placeBlocks(tracks);
		expect(placed.some((p) => p.wide)).toBe(false);
		expect(placed).toHaveLength(3);
	});
});

it("marks the last minute even when it is not a multiple of five", () => {
	render(
		<TrackTimeline
			label="Aquecimento"
			tracks={[{ key: "a", title: "Campo", blocks: [{ title: "Ativar", minutes: 23 }] }]}
		/>,
	);
	expect(screen.getByText("23")).toBeTruthy();
});
