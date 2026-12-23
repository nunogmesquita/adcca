import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SearchField } from "./SearchField";

afterEach(cleanup);

describe("SearchField", () => {
	it("is a search box named by its label, saying what to type", async () => {
		const onChange = vi.fn();
		render(
			<SearchField
				value=""
				onChange={onChange}
				label="Pesquisar jogadas"
				placeholder="Pesquisar por nome"
			/>,
		);
		const box = screen.getByRole("searchbox", { name: "Pesquisar jogadas" });
		expect(box).toHaveAttribute("placeholder", "Pesquisar por nome");
		await userEvent.type(box, "a");
		expect(onChange).toHaveBeenCalledWith("a");
	});

	it("shows its label beside other fields when asked", () => {
		render(<SearchField value="" onChange={vi.fn()} label="Pesquisar" showLabel />);
		expect(screen.getByText("Pesquisar")).not.toHaveClass("sr-only");
	});
});
