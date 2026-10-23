import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { StatCard } from "./StatCard";

afterEach(() => {
	cleanup();
});

function show(props: Partial<React.ComponentProps<typeof StatCard>> = {}) {
	return render(
		<MemoryRouter>
			<StatCard label="Atletas" value="42" to="/treinador/atletas" {...props} />
		</MemoryRouter>,
	);
}

describe("StatCard", () => {
	it("is a link that shows the number under its label", () => {
		show({ subtitle: "em 3 equipas" });

		const link = screen.getByRole("link");
		expect(link).toHaveAttribute("href", "/treinador/atletas");
		expect(link).toHaveTextContent("Atletas");
		expect(link).toHaveTextContent("42");
		expect(link).toHaveTextContent("em 3 equipas");
	});

	it("leaves out the subtitle when there is none", () => {
		show();

		expect(screen.getByRole("link").querySelectorAll("p")).toHaveLength(2);
	});

	it("draws attention with the warning tokens, not fixed colours", () => {
		show({ variant: "warning" });

		const classes = screen.getByRole("link").className;
		expect(classes).toContain("bg-status-warning-bg");
		expect(classes).not.toMatch(/\b(?:amber|yellow|red)-\d/);
	});

	it("shows extra context under the number", () => {
		show({ footer: <span>32% pago</span> });

		expect(screen.getByRole("link")).toHaveTextContent("32% pago");
	});
});
