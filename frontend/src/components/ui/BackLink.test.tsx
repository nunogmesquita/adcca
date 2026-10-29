import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BackLink } from "./BackLink";

afterEach(cleanup);

describe("BackLink", () => {
	it("shows the label and calls onClick", async () => {
		// Given
		const onClick = vi.fn();
		const user = userEvent.setup();
		render(<BackLink onClick={onClick}>Voltar</BackLink>);

		// When
		await user.click(screen.getByRole("button", { name: "← Voltar" }));

		// Then
		expect(onClick).toHaveBeenCalledOnce();
	});

	it("has no horizontal padding, so it lines up with the page content", () => {
		// When
		render(<BackLink>Voltar</BackLink>);

		// Then
		expect(screen.getByRole("button", { name: "← Voltar" }).className).not.toMatch(/\bp[xl]-/);
	});
});
