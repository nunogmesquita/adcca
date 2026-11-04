import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { PortalChildSummary } from "@/api/parentPortal";
import { RenewalBanner } from "./RenewalBanner";

afterEach(cleanup);

const child = (id: string, name: string): PortalChildSummary => ({
	id,
	name,
	birthDate: "2016-03-03",
	archived: false,
	activities: [],
	renewable: true,
});

describe("RenewalBanner", () => {
	it("offers to renew each child without an enrolment, from the portal", () => {
		render(
			<MemoryRouter>
				<RenewalBanner season="2027/2028" pending={[child("a", "Tomás"), child("b", "Inês")]} />
			</MemoryRouter>,
		);

		expect(
			screen.getByRole("heading", { name: "Inscrições para 2027/2028 abertas" }),
		).toBeInTheDocument();
		const links = screen.getAllByRole("link", { name: "Renovar" });
		expect(links).toHaveLength(2);
		expect(links[0]).toHaveAttribute("href", "/inscricoes/renovacao/a?origem=portal");
	});

	it("is hidden when every child is enrolled", () => {
		const { container } = render(
			<MemoryRouter>
				<RenewalBanner season="2027/2028" pending={[]} />
			</MemoryRouter>,
		);

		expect(container).toBeEmptyDOMElement();
	});
});
