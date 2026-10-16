import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Alert } from "./Alert";

afterEach(() => {
	cleanup();
});

describe("Alert", () => {
	it("announces danger right away", () => {
		render(<Alert tone="danger">Não foi possível guardar</Alert>);

		expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível guardar");
	});

	it("shows warning, success and info as a polite status", () => {
		render(
			<>
				<Alert tone="warning">A sessão vai expirar</Alert>
				<Alert tone="success">Guardado</Alert>
				<Alert tone="info">Sem alterações</Alert>
			</>,
		);

		expect(screen.getAllByRole("status")).toHaveLength(3);
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("defaults to danger and renders its action", () => {
		render(<Alert action={<button type="button">Tentar de novo</button>}>Falhou</Alert>);

		expect(screen.getByRole("alert")).toHaveTextContent("Falhou");
		expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
	});

	it.each(["danger", "warning", "success", "info"] as const)(
		"%s is coloured from the theme tokens only, so dark mode follows",
		(tone) => {
			render(<Alert tone={tone}>Mensagem</Alert>);

			const classes = screen.getByText("Mensagem").parentElement?.className ?? "";
			expect(classes).toContain(`bg-status-${tone}-bg`);
			expect(classes).toContain(`text-status-${tone}-text`);
			expect(classes).not.toMatch(/\b(?:red|amber|green|blue)-\d/);
		},
	);
});
