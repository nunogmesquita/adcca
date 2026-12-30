import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@/i18n";
import { associationSettings } from "../settingsFixtures";
import { DiscountsSection } from "./DiscountsSection";
import { PaymentsSection } from "./PaymentsSection";

afterEach(cleanup);

const form = associationSettings();

describe("PaymentsSection", () => {
	it("is a card of its own, with the payment day and the three terms", () => {
		// When
		render(
			<PaymentsSection
				form={form}
				onChange={vi.fn()}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);

		// Then
		expect(screen.getByRole("heading", { name: t("admin.settings.payments.title") })).toBeVisible();
		expect(screen.getByLabelText(t("admin.settings.payments.paymentDayLabel"))).toHaveValue(1);
		expect(screen.getByLabelText(/dias até ao vencimento/i)).toHaveValue(8);
		expect(screen.getByRole("button", { name: t("common.save") })).toBeInTheDocument();
	});

	it("shows 1, not 01, when 1 is typed over a 0 in the payment day", () => {
		// Given
		render(
			<PaymentsSection
				form={form}
				onChange={vi.fn()}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);
		const input = screen.getByLabelText(t("admin.settings.payments.paymentDayLabel"));

		// When
		fireEvent.change(input, { target: { value: "01" } });

		// Then
		expect((input as HTMLInputElement).value).toBe("1");
	});

	it("reports a changed payment day on the whole settings object", () => {
		// Given
		const onChange = vi.fn();
		render(
			<PaymentsSection
				form={form}
				onChange={onChange}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);

		// When
		fireEvent.change(screen.getByLabelText(t("admin.settings.payments.paymentDayLabel")), {
			target: { value: "5" },
		});

		// Then
		expect(onChange).toHaveBeenCalledWith({ ...form, paymentDayOfMonth: 5 });
	});

	it("puts the invoices on our payment page with a switch", () => {
		// Given
		const onChange = vi.fn();
		render(
			<PaymentsSection
				form={form}
				onChange={onChange}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);

		// When
		fireEvent.click(
			screen.getByRole("switch", { name: t("admin.settings.payments.ownPageLabel") }),
		);

		// Then
		expect(onChange).toHaveBeenCalledWith({ ...form, invoicesOnPaymentPage: true });
	});
});

describe("DiscountsSection", () => {
	it("no longer holds the payment fields", () => {
		// When
		render(
			<DiscountsSection
				form={form}
				onChange={vi.fn()}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);

		// Then
		expect(screen.queryByLabelText(t("admin.settings.payments.paymentDayLabel"))).toBeNull();
		expect(screen.queryByLabelText(/dias até ao vencimento/i)).toBeNull();
		expect(
			screen.getByLabelText(t("admin.settings.discounts.siblingDiscount")),
		).toBeInTheDocument();
	});
});
