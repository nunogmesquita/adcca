import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ChangeHistory } from "./ChangeHistory";

afterEach(cleanup);

describe("ChangeHistory", () => {
	it("words each change and says who made it", () => {
		render(
			<ChangeHistory
				changes={[
					{
						id: "1",
						kind: "EDIT",
						actor: "PARENT",
						athleteName: null,
						changes: [{ field: "phone", from: "913000111", to: "912345678" }],
						requestedEmail: null,
						status: null,
						resolutionNote: null,
						createdAt: "2026-11-02T10:00:00Z",
					},
					{
						id: "2",
						kind: "EDIT",
						actor: "ADMIN",
						athleteName: "Tomás",
						changes: [{ field: "birthDate", from: "2016-03-03", to: "2015-03-03" }],
						requestedEmail: null,
						status: null,
						resolutionNote: null,
						createdAt: "2026-09-15T10:00:00Z",
					},
					{
						id: "3",
						kind: "EMAIL_CHANGE_REQUEST",
						actor: "PARENT",
						athleteName: null,
						changes: [],
						requestedEmail: "nova@exemplo.pt",
						status: "PENDING",
						resolutionNote: null,
						createdAt: "2026-11-02T10:00:00Z",
					},
				]}
			/>,
		);

		expect(screen.getByText("Telemóvel de 913000111 para 912345678")).toBeInTheDocument();
		expect(
			screen.getByText("Tomás: Data de nascimento de 03/03/2016 para 03/03/2015"),
		).toBeInTheDocument();
		expect(screen.getByText("Pela secretaria, a 15/09/2026")).toBeInTheDocument();
		expect(
			screen.getByText("Pedido de mudança de email para nova@exemplo.pt (à espera da secretaria)"),
		).toBeInTheDocument();
	});

	it("says when there is nothing yet", () => {
		render(<ChangeHistory changes={[]} />);
		expect(screen.getByText("Ainda não há alterações registadas.")).toBeInTheDocument();
	});
});
