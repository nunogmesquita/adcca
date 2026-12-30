import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NewCampBooking } from "./NewCampBooking";

afterEach(cleanup);

function show(address: string, fetchEdition: (id: string) => Promise<{ name: string }>) {
	render(
		<MemoryRouter initialEntries={[address]}>
			<Routes>
				<Route
					path="/new"
					element={
						<NewCampBooking listPath="/list" fetchEdition={fetchEdition}>
							{(edition) => <p>Nova inscrição em {edition.name}</p>}
						</NewCampBooking>
					}
				/>
				<Route path="/list" element={<p>Lista</p>} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("NewCampBooking", () => {
	it("shows the form for the edition in the address", async () => {
		const fetchEdition = vi.fn().mockResolvedValue({ name: "Verão 2027" });
		show("/new?edition=ed1", fetchEdition);

		expect(await screen.findByText("Nova inscrição em Verão 2027")).toBeInTheDocument();
		expect(fetchEdition).toHaveBeenCalledWith("ed1");
	});

	it("offers to try again when the edition can't be loaded", async () => {
		const fetchEdition = vi
			.fn()
			.mockRejectedValueOnce(new Error("HTTP 500"))
			.mockResolvedValue({ name: "Verão 2027" });
		show("/new?edition=ed1", fetchEdition);

		await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

		expect(await screen.findByText("Nova inscrição em Verão 2027")).toBeInTheDocument();
	});

	it("goes back to the list when the address has no edition", async () => {
		const fetchEdition = vi.fn();
		show("/new", fetchEdition);

		expect(await screen.findByText("Lista")).toBeInTheDocument();
		expect(fetchEdition).not.toHaveBeenCalled();
	});
});
