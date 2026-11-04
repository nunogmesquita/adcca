import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmailChangeRequestItem } from "./EmailChangeRequestItem";

afterEach(cleanup);

const request = {
	id: "r",
	parentId: "p",
	parentName: "Ana Ferreira",
	currentEmail: "ana@exemplo.pt",
	requestedEmail: "ana.nova@exemplo.pt",
	note: "mudei de email",
	createdAt: "2026-11-02T10:00:00Z",
};

describe("EmailChangeRequestItem", () => {
	it("applies the request", async () => {
		const onApply = vi.fn().mockResolvedValue(undefined);
		render(
			<MemoryRouter>
				<ul>
					<EmailChangeRequestItem
						request={request}
						onNavigate={vi.fn()}
						onApply={onApply}
						onReject={vi.fn()}
					/>
				</ul>
			</MemoryRouter>,
		);

		expect(screen.getByText("De ana@exemplo.pt para ana.nova@exemplo.pt")).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));
		await waitFor(() => expect(onApply).toHaveBeenCalled());
	});

	it("rejects it with the reason typed", async () => {
		const onReject = vi.fn().mockResolvedValue(undefined);
		render(
			<MemoryRouter>
				<ul>
					<EmailChangeRequestItem
						request={request}
						onNavigate={vi.fn()}
						onApply={vi.fn()}
						onReject={onReject}
					/>
				</ul>
			</MemoryRouter>,
		);

		fireEvent.click(screen.getByRole("button", { name: "Recusar" }));
		fireEvent.change(screen.getByLabelText(/Motivo/), {
			target: { value: "email de outra família" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Recusar pedido" }));

		await waitFor(() => expect(onReject).toHaveBeenCalledWith("email de outra família"));
	});
});
