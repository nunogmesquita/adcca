import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { DiagramFrame } from "@/api/coachMoves";
import { useDiagramEditor } from "../useDiagramEditor";
import { CourtBoardEditor } from "./CourtBoardEditor";

afterEach(cleanup);

let latest: DiagramFrame[] = [];

function Harness({ start }: { readonly start: DiagramFrame[] }) {
	const [frames, setFrames] = useState(start);
	latest = frames;
	const editor = useDiagramEditor(frames, setFrames);
	return <CourtBoardEditor editor={editor} />;
}

const court = () => screen.getByRole("application");

describe("CourtBoardEditor", () => {
	it("places a player with the tool in hand, nudges it with the keys and undoes", async () => {
		render(<Harness start={[{ view: "FULL", note: null, items: [] }]} />);
		await userEvent.click(screen.getByRole("button", { name: /Nosso/ }));
		fireEvent.pointerDown(court(), { button: 0, clientX: 0, clientY: 0, pointerId: 1 });
		expect(latest[0]?.items).toEqual([{ kind: "PLAYER", x: 0, y: 0, side: "OURS", label: "FX" }]);

		fireEvent.keyDown(court(), { key: "ArrowRight" });
		expect(latest[0]?.items[0]).toMatchObject({ x: 0.5 });
		fireEvent.keyDown(court(), { key: "Delete" });
		expect(latest[0]?.items).toHaveLength(0);

		await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));
		expect(latest[0]?.items).toHaveLength(1);
	});

	it("adds a step that starts where the last one ended, and shows the same view on every step", async () => {
		render(
			<Harness
				start={[
					{
						view: "FULL",
						note: "Início",
						items: [
							{ kind: "PLAYER", x: 10, y: 10, side: "OURS", label: "PV" },
							{ kind: "ARROW", style: "RUN", x: 10, y: 10, toX: 15, toY: 12 },
						],
					},
				]}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Adicionar passo" }));
		expect(latest).toHaveLength(2);
		expect(latest[1]?.items).toEqual([{ kind: "PLAYER", x: 15, y: 12, side: "OURS", label: "PV" }]);
		expect(screen.getByRole("button", { name: /Passo 2/ }).getAttribute("aria-current")).toBe(
			"step",
		);

		await userEvent.click(screen.getByRole("button", { name: "Meio-campo ataque" }));
		expect(latest.map((f) => f.view)).toEqual(["HALF_ATTACK", "HALF_ATTACK"]);
	});
});
