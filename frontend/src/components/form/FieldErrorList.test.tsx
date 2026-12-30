import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FieldErrorList } from "./FieldErrorList";

describe("FieldErrorList", () => {
	it("lists each field with its message", () => {
		render(
			<FieldErrorList
				items={[
					{ key: "a", label: "Data de nascimento", message: "deve ser no passado" },
					{ key: "b", label: "Email", message: "inválido" },
				]}
			/>,
		);
		expect(screen.getByText("Data de nascimento")).toBeInTheDocument();
		expect(screen.getByText(/deve ser no passado/)).toBeInTheDocument();
		expect(screen.getByText(/inválido/)).toBeInTheDocument();
	});

	it("offers a fix link only for fields that have a step", async () => {
		const onFix = vi.fn();
		render(
			<FieldErrorList
				items={[
					{ key: "a", label: "Data", message: "x", onFix },
					{ key: "b", label: "Outro", message: "y" },
				]}
			/>,
		);
		const fix = screen.getAllByRole("button", { name: "Corrigir" });
		expect(fix).toHaveLength(1);
		await userEvent.click(fix[0]!);
		expect(onFix).toHaveBeenCalledOnce();
	});

	it("renders nothing without errors", () => {
		const { container } = render(<FieldErrorList items={[]} />);
		expect(container).toBeEmptyDOMElement();
	});
});
