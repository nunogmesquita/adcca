import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CampBillingGap } from "./CampBillingGap";

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("CampBillingGap", () => {
	it("shows nothing when the place is billed in full", () => {
		const { container } = render(
			<CampBillingGap
				enrollmentId="enr-1"
				billingToSettle={0}
				billAgain={vi.fn()}
				onBilled={vi.fn()}
			/>,
		);
		expect(container).toBeEmptyDOMElement();
	});

	it("bills the place again and hands back the updated place", async () => {
		const updated = { id: "enr-1", billingToSettle: 0 };
		const billAgain = vi.fn().mockResolvedValue(updated);
		const onBilled = vi.fn();
		render(
			<CampBillingGap
				enrollmentId="enr-1"
				billingToSettle={45}
				billAgain={billAgain}
				onBilled={onBilled}
			/>,
		);

		expect(
			screen.getByText(/A faturação desta inscrição falhou: falta acertar 45,00/),
		).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Faturar novamente" }));

		expect(billAgain).toHaveBeenCalledWith("enr-1");
		expect(onBilled).toHaveBeenCalledWith(updated);
		expect(
			await screen.findByText(/O EE recebe os dados de pagamento por email/),
		).toBeInTheDocument();
	});
});
