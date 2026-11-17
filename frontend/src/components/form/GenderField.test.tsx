import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GenderField } from "./GenderField";

afterEach(cleanup);

describe("GenderField", () => {
	it("asks for one while none is set, and passes the chosen one", async () => {
		const onChange = vi.fn();
		render(<GenderField value="" onChange={onChange} required />);
		expect(screen.getByRole("option", { name: "Selecionar..." })).toBeInTheDocument();
		await userEvent.selectOptions(screen.getByLabelText(/Género/), "F");
		expect(onChange).toHaveBeenCalledWith("F");
	});

	it("reads as the word when not editing", () => {
		render(<GenderField value="M" onChange={vi.fn()} editing={false} />);
		expect(screen.getByText("Masculino")).toBeInTheDocument();
	});
});
