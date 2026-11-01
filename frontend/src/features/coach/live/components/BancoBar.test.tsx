import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BancoBar } from "./BancoBar";

afterEach(cleanup);

function show() {
	const onRecord = vi.fn();
	render(
		<BancoBar
			teamName="Iniciados A"
			opponent="GD Vilar"
			mode="SIMPLE"
			onCourt={[{ id: "a", name: "Rui", jerseyNumber: 4 }]}
			enabled
			onRecord={onRecord}
			onMore={vi.fn()}
		/>,
	);
	return onRecord;
}

const tap = (name: string) => userEvent.click(screen.getByRole("button", { name }));

describe("BancoBar", () => {
	it("records a goal in one tap", async () => {
		const onRecord = show();
		await tap("Golo deles");
		expect(onRecord).toHaveBeenCalledWith([{ type: "GOAL", team: "THEM" }]);
	});

	it("asks for the shooter on our shots", async () => {
		const onRecord = show();
		await tap("Remate");
		await tap("Iniciados A");
		await tap("Enquadrado");
		await tap("4 · Rui");
		expect(onRecord).toHaveBeenCalledWith([
			{ type: "SHOT", team: "US", outcome: "ENQUADRADO", athleteId: "a" },
		]);
	});

	it("keeps corners as corners and the other set pieces apart", async () => {
		const onRecord = show();
		await tap("Bola parada");
		await tap("GD Vilar");
		await tap("Livre");
		expect(onRecord).toHaveBeenCalledWith([{ type: "SET_PIECE", team: "THEM", outcome: "LIVRE" }]);
	});

	it("asks only team and colour for their cards", async () => {
		const onRecord = show();
		await tap("Cartão");
		await tap("GD Vilar");
		await tap("Cartão amarelo");
		expect(onRecord).toHaveBeenCalledWith([{ type: "YELLOW", team: "THEM" }]);
	});
});
