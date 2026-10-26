import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { ChoiceCards } from "./ChoiceCards";
import { REQUIRED_MARK } from "./FormField";

afterEach(cleanup);

const ROLES = [
	{ value: "COACH", label: "Treinador", description: "Treinos durante a época." },
	{ value: "MONITOR", label: "Monitor", description: "Férias e colónias." },
] as const;

function Harness({ error }: Readonly<{ error?: string }>) {
	const [role, setRole] = useState<"COACH" | "MONITOR" | null>(null);
	return (
		<>
			<ChoiceCards
				legend="Função"
				name="role"
				options={ROLES}
				value={role}
				onChange={setRole}
				required
				error={error}
			/>
			<output>{role ?? "none"}</output>
		</>
	);
}

describe("ChoiceCards", () => {
	it("is a required group of radios named by their title and described by their text", () => {
		render(<Harness />);

		expect(screen.getByRole("group", { name: "Função" })).toBeInTheDocument();
		expect(screen.getByText("Função").className).toContain(REQUIRED_MARK);
		const coach = screen.getByRole("radio", { name: "Treinador" });
		expect(coach).toBeRequired();
		expect(coach).toHaveAccessibleDescription("Treinos durante a época.");
	});

	it("selects by clicking a card and moves the selection with arrow keys", async () => {
		const user = userEvent.setup();
		render(<Harness />);

		await user.click(screen.getByText("Férias e colónias."));
		expect(screen.getByRole("radio", { name: "Monitor" })).toBeChecked();
		expect(screen.getByRole("status")).toHaveTextContent("MONITOR");

		await user.keyboard("{ArrowLeft}");
		expect(screen.getByRole("radio", { name: "Treinador" })).toBeChecked();
		expect(screen.getByRole("status")).toHaveTextContent("COACH");
	});

	it("shows an error and marks the radios invalid", () => {
		render(<Harness error="Escolhe uma opção." />);

		expect(screen.getByRole("group", { name: "Função" })).toHaveAccessibleDescription(
			"Escolhe uma opção.",
		);
		for (const radio of screen.getAllByRole("radio")) {
			expect(radio).toHaveAttribute("aria-invalid", "true");
		}
	});
});
