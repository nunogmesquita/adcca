import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { ProgramEnrollment } from "./ProgramEnrollment";

afterEach(() => {
	cleanup();
});

function renderEnrollment(open: boolean | null) {
	return render(
		<MemoryRouter>
			<ProgramEnrollment
				open={open}
				enrollTo="/inscricoes/colonias"
				openTitle="Garante o lugar"
				openDescription="Vagas limitadas."
				closedTitle="Ainda não há edição aberta"
				closedDescription="Fica atento."
				whatsAppMessage="Quando abrem?"
			/>
		</MemoryRouter>,
	);
}

describe("ProgramEnrollment", () => {
	it("shows nothing while it is not yet known whether enrolments are open", () => {
		const { container } = renderEnrollment(null);
		expect(container).toBeEmptyDOMElement();
	});

	it("links to the enrolment form while an edition is open", () => {
		renderEnrollment(true);

		expect(screen.getByText("Inscrições abertas")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Inscrever" })).toHaveAttribute(
			"href",
			"/inscricoes/colonias",
		);
	});

	it("offers WhatsApp instead when enrolments are closed", () => {
		renderEnrollment(false);

		expect(screen.getByText("Inscrições fechadas")).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: "Inscrever" })).toBeNull();
		expect(screen.getByRole("link", { name: "WhatsApp" }).getAttribute("href")).toContain(
			"Quando%20abrem%3F",
		);
	});
});
