import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AssociationSettings } from "@/api/settings";
import { SchedulesContentSection } from "./SchedulesContentSection";

function baseForm(overrides: Partial<AssociationSettings> = {}): AssociationSettings {
	return {
		siblingDiscount: 20,
		multiActivityDiscount: 20,
		coachChildDiscount: 20,
		siblingMultiActivityCumulative: false,
		siblingCoachChildCumulative: false,
		multiActivityCoachChildCumulative: false,
		paymentDayOfMonth: 8,
		paymentDueDays: 8,
		paymentGraceDays: 30,
		paymentReminderIntervalDays: 15,
		birthdayEmailEnabled: false,
		letterSignerName: "",
		letterSignerRole: "Presidente da Direção",
		schedulesInfoItems: [],
		...overrides,
	};
}

type Props = Partial<React.ComponentProps<typeof SchedulesContentSection>>;

/**
 * Renders the section and expands its collapsible body, since it is collapsed
 * by default (matching the "Modalidades, Locais e Programas" dropdown pattern).
 */
async function renderExpanded(props: Props = {}) {
	const user = userEvent.setup();
	render(
		<SchedulesContentSection
			form={props.form ?? baseForm()}
			onChange={props.onChange ?? vi.fn()}
			onSave={props.onSave ?? vi.fn()}
			loading={props.loading ?? false}
			message={props.message ?? null}
		/>,
	);
	await user.click(screen.getByRole("button", { name: "Página de Horários — Informações" }));
	return user;
}

afterEach(() => {
	cleanup();
});

describe("SchedulesContentSection", () => {
	it("adds a new empty item", async () => {
		const onChange = vi.fn();
		const user = await renderExpanded({ onChange });

		await user.click(screen.getByText("Adicionar nota"));

		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ schedulesInfoItems: [""] }));
	});

	it("edits an existing item", async () => {
		const onChange = vi.fn();
		const user = await renderExpanded({
			form: baseForm({ schedulesInfoItems: ["Nota original"] }),
			onChange,
		});

		const input = screen.getByDisplayValue("Nota original");
		await user.type(input, "!");

		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({ schedulesInfoItems: ["Nota original!"] }),
		);
	});

	it("removes an item", async () => {
		const onChange = vi.fn();
		const user = await renderExpanded({
			form: baseForm({ schedulesInfoItems: ["Primeira", "Segunda"] }),
			onChange,
		});

		const removeButtons = screen.getAllByLabelText("Eliminar");
		await user.click(removeButtons[0]);

		// Confirm in the dialog (its button has visible text; the row icons only have aria-labels)
		await user.click(screen.getByText("Eliminar"));

		expect(onChange).toHaveBeenCalledWith(
			expect.objectContaining({ schedulesInfoItems: ["Segunda"] }),
		);
	});

	it("reorders items with move up/down", async () => {
		const onChange = vi.fn();
		const user = await renderExpanded({
			form: baseForm({ schedulesInfoItems: ["Primeira", "Segunda"] }),
			onChange,
		});

		const moveDownButtons = screen.getAllByLabelText("Mover para baixo");
		await user.click(moveDownButtons[0]);

		expect(onChange).toHaveBeenCalledWith(
			expect.objectContaining({ schedulesInfoItems: ["Segunda", "Primeira"] }),
		);
	});

	it("disables move up for the first item and move down for the last item", async () => {
		await renderExpanded({ form: baseForm({ schedulesInfoItems: ["Única"] }) });

		expect(screen.getByLabelText("Mover para cima")).toBeDisabled();
		expect(screen.getByLabelText("Mover para baixo")).toBeDisabled();
	});

	it("shows the empty state when there are no items", async () => {
		await renderExpanded({ form: baseForm({ schedulesInfoItems: [] }) });

		expect(screen.getByText("Nenhuma nota adicionada.")).toBeInTheDocument();
	});
});
