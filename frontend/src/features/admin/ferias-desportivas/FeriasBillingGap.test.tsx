import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FeriasDesportivasEnrollmentResponse } from "@/api/feriasDesportivas";
import { FeriasBillingGap } from "./FeriasBillingGap";

const api = vi.hoisted(() => ({ billFeriasEnrollmentAgain: vi.fn() }));
vi.mock("@/api/adminFeriasDesportivas", () => api);

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function booking(billingToSettle: number) {
	return { id: "enr-1", billingToSettle } as FeriasDesportivasEnrollmentResponse;
}

describe("FeriasBillingGap", () => {
	it("shows nothing when the booking is billed in full", () => {
		const { container } = render(<FeriasBillingGap enrollment={booking(0)} onBilled={vi.fn()} />);
		expect(container).toBeEmptyDOMElement();
	});

	it("bills the booking again and hands back the updated booking", async () => {
		const updated = booking(0);
		api.billFeriasEnrollmentAgain.mockResolvedValue(updated);
		const onBilled = vi.fn();
		render(<FeriasBillingGap enrollment={booking(45)} onBilled={onBilled} />);

		expect(
			screen.getByText(/A faturação desta inscrição falhou: falta acertar 45,00/),
		).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Faturar novamente" }));

		expect(api.billFeriasEnrollmentAgain).toHaveBeenCalledWith("enr-1");
		expect(onBilled).toHaveBeenCalledWith(updated);
		expect(
			await screen.findByText(/O EE recebe os dados de pagamento por email/),
		).toBeInTheDocument();
	});
});
