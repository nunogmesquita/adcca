import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useCcRenewalRequest } from "./useCcRenewalRequest";

const mockRequestCcRenewal = vi.fn();
vi.mock("@/api/adminNotifications", () => ({
	requestCcRenewal: (...args: unknown[]) => mockRequestCcRenewal(...args),
}));

function Harness({ onRequested }: { onRequested: () => void }) {
	const cc = useCcRenewalRequest(onRequested);
	return (
		<>
			<button type="button" onClick={() => cc.ask({ athleteId: "a1", athleteName: "Rita" })}>
				ask
			</button>
			{cc.notice && <p>{cc.notice.message}</p>}
			{cc.dialog}
		</>
	);
}

describe("useCcRenewalRequest", () => {
	afterEach(() => {
		cleanup();
		mockRequestCcRenewal.mockReset();
	});

	it("sends nothing when the admin cancels", async () => {
		const user = userEvent.setup();
		render(<Harness onRequested={vi.fn()} />);

		await user.click(screen.getByRole("button", { name: "ask" }));
		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(mockRequestCcRenewal).not.toHaveBeenCalled();
	});

	it("says so when email is disabled", async () => {
		const user = userEvent.setup();
		const onRequested = vi.fn();
		mockRequestCcRenewal.mockResolvedValue({ requestedAt: "x", emailSent: false });
		render(<Harness onRequested={onRequested} />);

		await user.click(screen.getByRole("button", { name: "ask" }));
		await act(() => user.click(screen.getByRole("button", { name: "Enviar email" })));

		expect(onRequested).toHaveBeenCalled();
		expect(await screen.findByText(/envio de emails está desativado/)).toBeInTheDocument();
	});

	it("shows the error when the request fails", async () => {
		const user = userEvent.setup();
		const onRequested = vi.fn();
		mockRequestCcRenewal.mockRejectedValue(new Error("boom"));
		render(<Harness onRequested={onRequested} />);

		await user.click(screen.getByRole("button", { name: "ask" }));
		await act(() => user.click(screen.getByRole("button", { name: "Enviar email" })));

		expect(onRequested).not.toHaveBeenCalled();
		expect(await screen.findByText(/Não foi possível enviar o pedido|boom/)).toBeInTheDocument();
	});
});
