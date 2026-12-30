import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { CoachChildDiscount } from "./CoachChildDiscount";

afterEach(cleanup);

describe("CoachChildDiscount", () => {
	it("shows the discount as decided, never as a box to tick, with its rule in a tooltip", async () => {
		render(<CoachChildDiscount applies />);

		expect(screen.queryByRole("checkbox")).toBeNull();
		expect(screen.getByText("Sim")).toBeInTheDocument();
		expect(screen.queryByText(/associado a um treinador ou staff ativo/)).toBeNull();

		await userEvent.click(screen.getByRole("button", { name: /Desconto filho de treinador/ }));
		expect(await screen.findByText(/associado a um treinador ou staff ativo/)).toBeInTheDocument();
	});

	it("says no when neither a coach match nor a link applies", () => {
		render(<CoachChildDiscount applies={false} />);

		expect(screen.getByText("Não")).toBeInTheDocument();
	});
});
