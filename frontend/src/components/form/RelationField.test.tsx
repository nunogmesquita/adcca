import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RelationField } from "./RelationField";

afterEach(cleanup);

describe("RelationField", () => {
	it("asks for one while none is chosen, and passes the chosen one", async () => {
		const onChange = vi.fn();
		render(<RelationField value="" onChange={onChange} />);

		expect(screen.getByRole("combobox")).toBeRequired();
		expect(screen.getByRole("option", { name: "Selecionar..." })).toBeInTheDocument();
		await userEvent.selectOptions(screen.getByLabelText(/^Parentesco/), "MAE");

		expect(onChange).toHaveBeenCalledWith("MAE");
	});

	it("reads as the word when not editing", () => {
		render(<RelationField value="TUTOR" onChange={vi.fn()} editing={false} />);

		expect(screen.getByText("Tutor/a legal")).toBeInTheDocument();
	});
});
