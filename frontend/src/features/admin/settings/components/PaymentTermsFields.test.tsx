import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PaymentTermsFields } from "./PaymentTermsFields";

const values = { paymentDueDays: 8, paymentGraceDays: 30, paymentReminderIntervalDays: 15 };

afterEach(cleanup);

describe("PaymentTermsFields", () => {
	it("shows the three stored values", () => {
		render(<PaymentTermsFields values={values} onChange={vi.fn()} />);

		expect(screen.getByLabelText(/dias até ao vencimento/i)).toHaveValue(8);
		expect(screen.getByLabelText(/dias de validade após o vencimento/i)).toHaveValue(30);
		expect(screen.getByLabelText(/dias entre lembretes/i)).toHaveValue(15);
	});

	it("reports which setting changed, as a number", () => {
		const onChange = vi.fn();
		render(<PaymentTermsFields values={values} onChange={onChange} />);

		fireEvent.change(screen.getByLabelText(/dias entre lembretes/i), { target: { value: "10" } });

		expect(onChange).toHaveBeenCalledWith("paymentReminderIntervalDays", 10);
	});
});
