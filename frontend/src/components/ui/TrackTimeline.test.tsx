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
		expect(screen.getByRole("heading", { name: "Guarda-redes" })).toBeTruthy();
		expect(screen.getByText("Oposição, 6 min")).toBeTruthy();
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("says which block was picked", async () => {
		const onSelect = vi.fn();
		render(<TrackTimeline label="Aquecimento" tracks={tracks} onSelect={onSelect} />);
		await userEvent.click(screen.getByRole("button", { name: /Oposição/ }));
		expect(onSelect).toHaveBeenCalledWith("b", 1);
	});
});
