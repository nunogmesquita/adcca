import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { StepEditionCards } from "./StepEditionCards";

afterEach(cleanup);

const natal = {
	id: "e1",
	type: "CHRISTMAS",
	isOpen: true,
	startDate: "2026-12-21",
	endDate: "2026-12-23",
	observations: "Almoço incluído",
} as unknown as FeriasDesportivasEdition;
const verao = { ...natal, id: "e2", type: "SUMMER", isOpen: false } as FeriasDesportivasEdition;

function show(editions: FeriasDesportivasEdition[], onSelect = vi.fn()) {
	render(
		<MemoryRouter>
			<StepEditionCards editions={editions} onSelect={onSelect} />
		</MemoryRouter>,
	);
	return onSelect;
}

describe("StepEditionCards", () => {
	it("opens the open edition, with its dates and notes, and none of the others", async () => {
		const onSelect = show([natal, verao]);

		expect(screen.getAllByRole("button")).toHaveLength(4);
		expect(screen.getByRole("button", { name: /Verão/ })).toBeDisabled();
		const card = screen.getByRole("button", { name: /Natal/ });
		expect(card).toHaveTextContent("21/12/2026 – 23/12/2026");
		expect(card).toHaveTextContent("Almoço incluído");
		await userEvent.click(card);
		expect(onSelect).toHaveBeenCalledExactlyOnceWith(natal);
	});

	it("says so above the cards when none is open", () => {
		show([verao]);

		expect(screen.getByText("Ainda não há uma edição aberta")).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Edições" })).toBeInTheDocument();
	});
});
