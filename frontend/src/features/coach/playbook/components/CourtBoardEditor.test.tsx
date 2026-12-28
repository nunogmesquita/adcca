import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DiagramFrame } from "@/api/coachMoves";
import { useDiagramEditor } from "../useDiagramEditor";
import { CourtBoardEditor } from "./CourtBoardEditor";

afterEach(cleanup);

let latest: DiagramFrame[] = [];

function Harness({
	start,
	exercise,
}: {
	readonly start: DiagramFrame[];
	readonly exercise?: boolean;
}) {
	const [frames, setFrames] = useState(start);
	latest = frames;
	const editor = useDiagramEditor(frames, setFrames);
	return <CourtBoardEditor editor={editor} exercise={exercise} />;
}

const court = () => screen.getByRole("application");

/** jsdom has no layout: one metre of court is one pixel of the pointer. */
beforeEach(() => {
	const identity = { inverse: () => identity };
	Object.assign(SVGElement.prototype, { getScreenCTM: () => identity });
	vi.stubGlobal(
		"DOMPoint",
		class {
			constructor(
				readonly x: number,
				readonly y: number,
			) {}
			matrixTransform() {
				return this;
			}
		},
	);
});
afterEach(() => {
	Reflect.deleteProperty(SVGElement.prototype, "getScreenCTM");
	vi.unstubAllGlobals();
});

const at = (x: number, y: number) => ({ button: 0, pointerId: 1, clientX: x, clientY: y });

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

	it("moves what is on the court with the cursor, even with a placing tool in hand", async () => {
		const { container } = render(
			<Harness
				start={[
					{
						view: "FULL",
						note: null,
						items: [{ kind: "PLAYER", x: 10, y: 10, side: "OURS", label: "FX" }],
					},
				]}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: /Bola/ }));
		const handle = container.querySelector("circle.cursor-move") as SVGCircleElement;
		fireEvent.pointerDown(handle, at(10, 10));
		// Many movements smaller than the rounding still add up.
		for (let i = 1; i <= 100; i++) fireEvent.pointerMove(court(), at(10 + i * 0.03, 10));
		fireEvent.pointerUp(court(), at(13, 10));
		expect(latest[0]?.items).toEqual([{ kind: "PLAYER", x: 13, y: 10, side: "OURS", label: "FX" }]);

		await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));
		expect(latest[0]?.items[0]).toMatchObject({ x: 10 });
	});

	it("draws a line and resizes it from either end", async () => {
		const { container } = render(<Harness start={[{ view: "FULL", note: null, items: [] }]} />);
		await userEvent.click(screen.getByRole("button", { name: "Linha" }));
		fireEvent.pointerDown(court(), at(5, 5));
		fireEvent.pointerMove(court(), at(15, 5));
		fireEvent.pointerUp(court(), at(15, 5));
		expect(latest[0]?.items[0]).toMatchObject({ style: "LINE", x: 5, y: 5, toX: 15, toY: 5 });

		const drag = (end: string, x: number, y: number) => {
			fireEvent.pointerDown(container.querySelector(`[data-end=${end}]`) as Element, at(0, 0));
			fireEvent.pointerMove(court(), at(x, y));
			fireEvent.pointerUp(court(), at(x, y));
		};
		drag("start", 2, 8);
		drag("end", 20, 12);
		expect(latest[0]?.items[0]).toMatchObject({ x: 2, y: 8, toX: 20, toY: 12 });
	});

	it("writes on the picked player straight from the keyboard", async () => {
		const { container } = render(
			<Harness
				start={[
					{
						view: "FULL",
						note: null,
						items: [{ kind: "PLAYER", x: 10, y: 10, side: "OURS", label: "FX" }],
					},
				]}
			/>,
		);
		const handle = container.querySelector("circle.cursor-move") as SVGCircleElement;
		fireEvent.pointerDown(handle, at(10, 10));
		fireEvent.pointerUp(court(), at(10, 10));
		expect(court()).toHaveFocus();
		await userEvent.keyboard("pv");
		expect(latest[0]?.items[0]?.label).toBe("PV");
	});

	it("picks several with Cmd, moves and deletes them together, and clears the court", async () => {
		const player = (x: number, label: string) =>
			({ kind: "PLAYER", x, y: 10, side: "OURS", label }) as const;
		const { container } = render(
			<Harness
				start={[
					{
						view: "FULL",
						note: null,
						items: [player(5, "FX"), player(10, "AD"), player(20, "PV")],
					},
				]}
			/>,
		);
		const handles = () => container.querySelectorAll<SVGCircleElement>("circle.cursor-move");
		const tap = (index: number, x: number, metaKey = false) => {
			fireEvent.pointerDown(handles()[index] as SVGCircleElement, { ...at(x, 10), metaKey });
			fireEvent.pointerUp(court(), at(x, 10));
		};
		tap(0, 5);
		tap(1, 10, true);
		fireEvent.pointerDown(handles()[1] as SVGCircleElement, at(10, 10));
		fireEvent.pointerMove(court(), at(12, 11));
		fireEvent.pointerUp(court(), at(12, 11));
		expect(latest[0]?.items.map((i) => [i.x, i.y])).toEqual([
			[7, 11],
			[12, 11],
			[20, 10],
		]);

		fireEvent.keyDown(court(), { key: "Delete" });
		expect(latest[0]?.items.map((i) => i.label)).toEqual(["PV"]);
		await userEvent.click(screen.getByRole("button", { name: "Limpar o campo" }));
		expect(latest[0]?.items).toEqual([]);
		await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));
		expect(latest[0]?.items).toHaveLength(1);
	});

	it("puts training material on an exercise's court only, and turns it", async () => {
		const empty: DiagramFrame[] = [{ view: "FULL", note: null, items: [] }];
		const { unmount } = render(<Harness start={empty} />);
		expect(screen.queryByRole("button", { name: "Barreira" })).toBeNull();
		unmount();
		render(<Harness start={empty} exercise />);
		expect(screen.queryByRole("button", { name: "Adicionar passo" })).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Barreira" }));
		fireEvent.pointerDown(court(), at(10, 10));
		fireEvent.pointerUp(court(), at(10, 10));
		fireEvent.change(screen.getByRole("slider"), { target: { value: "90" } });
		expect(latest[0]?.items).toEqual([
			{ kind: "OBJECT", x: 10, y: 10, material: "BARREIRAS", angle: 90 },
		]);
	});

	it("resizes a zone by dragging a corner", async () => {
		const { container } = render(<Harness start={[{ view: "FULL", note: null, items: [] }]} />);
		await userEvent.click(screen.getByRole("button", { name: "Zona" }));
		fireEvent.pointerDown(court(), at(10, 10));
		fireEvent.pointerUp(court(), at(10, 10));
		const corner = container.querySelector('[data-corner="bottom-right"]') as SVGCircleElement;
		fireEvent.pointerDown(corner, at(12, 12));
		fireEvent.pointerMove(court(), at(18, 15));
		fireEvent.pointerUp(court(), at(18, 15));
		expect(latest[0]?.items).toEqual([{ kind: "ZONE", x: 8, y: 8, w: 10, h: 7 }]);
	});

	it("starts an arrow on a player, then goes back to the cursor", async () => {
		const { container } = render(
			<Harness
				start={[
					{
						view: "FULL",
						note: null,
						items: [{ kind: "PLAYER", x: 10, y: 10, side: "OURS", label: "FX" }],
					},
				]}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Desmarcação" }));
		expect(container.querySelector(".cursor-move")).toBeNull();
		fireEvent.pointerDown(court(), at(10, 10));
		fireEvent.pointerMove(court(), at(20, 12));
		fireEvent.pointerUp(court(), at(20, 12));
		expect(latest[0]?.items[1]).toMatchObject({ kind: "ARROW", style: "RUN", toX: 20, toY: 12 });
		expect(screen.getByRole("button", { name: "Mover" })).toHaveAttribute("aria-pressed", "true");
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

		await userEvent.click(screen.getByRole("radio", { name: "Meio-campo ataque" }));
		expect(latest.map((f) => f.view)).toEqual(["HALF_ATTACK", "HALF_ATTACK"]);
	});

	it("plays the move in place of the drawing, until a tool or step is picked", async () => {
		const empty: DiagramFrame = { view: "FULL", note: null, items: [] };
		render(<Harness start={[empty, { ...empty, note: "Remate" }]} />);
		await userEvent.click(screen.getByRole("button", { name: "Ver animação" }));
		expect(screen.getByRole("img", { name: "Animação da jogada" })).toBeInTheDocument();
		expect(screen.queryByRole("application")).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Bola" }));
		expect(court()).toBeInTheDocument();
	});

	it("gives an exercise more colours, named under the court, and recolours several players", async () => {
		render(<Harness start={[{ view: "FULL", note: null, items: [] }]} exercise />);
		await userEvent.click(screen.getByRole("button", { name: "Rosa" }));
		fireEvent.pointerDown(court(), at(5, 5));
		fireEvent.pointerUp(court(), at(5, 5));
		expect(latest[0]?.items[0]).toMatchObject({ side: "PINK", label: "1" });

		fireEvent.change(screen.getByRole("textbox", { name: "Nome da cor Rosa" }), {
			target: { value: "Joker" },
		});
		expect(latest[0]?.items[0]).toMatchObject({ label: "J" });
		await userEvent.click(screen.getByRole("button", { name: "Joker" }));
		fireEvent.pointerDown(court(), at(15, 5));
		fireEvent.pointerUp(court(), at(15, 5));
		expect(latest[0]?.items[1]).toMatchObject({ side: "PINK", label: "J" });
		expect(court().textContent).toContain("Joker");

		// The strip with the names is not a place to put players.
		fireEvent.pointerDown(court(), at(15, 22));
		expect(latest[0]?.items).toHaveLength(2);

		await userEvent.click(screen.getByRole("button", { name: "Mover" }));
		const handles = court().querySelectorAll("circle.cursor-move");
		fireEvent.pointerDown(handles[0] as Element, at(5, 5));
		fireEvent.pointerUp(court(), at(5, 5));
		fireEvent.pointerDown(handles[1] as Element, { ...at(15, 5), metaKey: true });
		const picker = screen.getByRole("group", { name: "Cor" });
		await userEvent.click(within(picker).getByRole("button", { name: "Azul" }));
		expect(latest[0]?.items.map((i) => i.side)).toEqual(["BLUE", "BLUE"]);
	});

	it("keeps a move to ours and theirs", () => {
		render(<Harness start={[{ view: "FULL", note: null, items: [] }]} />);
		expect(screen.getByRole("button", { name: "Nosso" })).toBeTruthy();
		expect(screen.queryByRole("button", { name: "Azul" })).toBeNull();
	});
});
