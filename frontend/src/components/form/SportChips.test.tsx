import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SportChips } from "./SportChips";

afterEach(cleanup);

describe("SportChips", () => {
	it("shows every sport with the chosen ones pressed", () => {
		render(
			<SportChips sports={["Futsal", "Prolongamento"]} selected={["Futsal"]} onToggle={() => {}} />,
		);

		expect(screen.getByRole("button", { name: "Futsal" })).toHaveAttribute("aria-pressed", "true");
		expect(screen.getByRole("button", { name: "Prolongamento" })).toHaveAttribute(
			"aria-pressed",
			"false",
		);
	});

	it("toggles the sport by its server name", async () => {
		const onToggle = vi.fn();
		render(<SportChips sports={["Dança Criativa"]} selected={[]} onToggle={onToggle} />);

		await userEvent.click(screen.getByRole("button", { name: "Dança Criativa" }));
		expect(onToggle).toHaveBeenCalledWith("Dança Criativa");
	});
});
