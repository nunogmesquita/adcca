import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AthletePicker, activeAthletes } from "./AthletePicker";

afterEach(cleanup);

function renderWithRouter(ui: ReactElement) {
	return render(<MemoryRouter>{ui}</MemoryRouter>);
}

const ana = { id: "a", name: "Ana", birthDate: "2014-01-01" };
const rui = { id: "r", name: "Rui", birthDate: "2012-05-05", archived: true };

describe("AthletePicker", () => {
	it("tags an archived child, who can still be picked to renew", async () => {
		const onSelect = vi.fn();
		renderWithRouter(<AthletePicker athletes={[ana, rui]} onSelect={onSelect} />);

		expect(screen.getByText("Inativo/a")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: /Rui/ }));
		expect(onSelect).toHaveBeenCalledWith("r");
	});

	it("points to the club when the child is not listed", () => {
		renderWithRouter(<AthletePicker athletes={[]} onSelect={vi.fn()} />);

		expect(screen.getByText(/Não encontrámos atletas/)).toBeInTheDocument();
		expect(screen.getByText(/registado\/a com outro email, contacte o clube/)).toBeInTheDocument();
	});

	it("offers a way back to the enrollment choices when no athlete was found", () => {
		renderWithRouter(<AthletePicker athletes={[]} onSelect={vi.fn()} />);

		expect(screen.getByRole("link", { name: /Voltar/ })).toHaveAttribute("href", "/inscricoes");
	});

	it("offers no way back when there are athletes to pick", () => {
		renderWithRouter(<AthletePicker athletes={[ana]} onSelect={vi.fn()} />);

		expect(screen.queryByRole("link", { name: /Voltar/ })).toBeNull();
	});

	it("leaves archived children out of flows other than renewal", () => {
		expect(activeAthletes([ana, rui])).toEqual([ana]);
	});
});
