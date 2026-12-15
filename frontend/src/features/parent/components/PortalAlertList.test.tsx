import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { PortalAlertList } from "./PortalAlertList";

afterEach(cleanup);

describe("PortalAlertList", () => {
	it("words each alert with the child's first name and links the CC one to the child", () => {
		render(
			<MemoryRouter>
				<PortalAlertList
					alerts={[
						{
							kind: "CC_EXPIRING",
							athleteId: "t",
							athleteName: "Tomás Ferreira",
							date: "2026-11-30",
						},
						{ kind: "EMD_MISSING", athleteId: "i", athleteName: "Inês Ferreira", date: null },
					]}
				/>
			</MemoryRouter>,
		);

		expect(
			screen.getByText("O documento de identificação de Tomás expira a 30/11/2026"),
		).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ver documentos" })).toHaveAttribute(
			"href",
			"/encarregado/filhos/t",
		);
		expect(screen.getByText("Falta o exame médico de Inês")).toBeInTheDocument();
	});

	it("renders nothing without alerts", () => {
		const { container } = render(<PortalAlertList alerts={[]} />);
		expect(container).toBeEmptyDOMElement();
	});
});
