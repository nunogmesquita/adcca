import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AddButton } from "./AddButton";

afterEach(cleanup);

describe("AddButton", () => {
	it("is named by its label and acts on click", async () => {
		const onClick = vi.fn();
		render(<AddButton label="Adicionar treinador" onClick={onClick} />);
		await userEvent.click(screen.getByRole("button", { name: "Adicionar treinador" }));
		expect(onClick).toHaveBeenCalledOnce();
	});

	it("matches the height of a form field", () => {
		render(<AddButton label="Adicionar" />);
		expect(screen.getByRole("button")).toHaveClass("h-11", "w-11");
	});
});
