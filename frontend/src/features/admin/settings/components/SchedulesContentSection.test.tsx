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
		birthdayEmailEnabled: false,
		schedulesInfoItems: [],
		...overrides,
	};
}

afterEach(() => {
	cleanup();
});

describe("SchedulesContentSection", () => {
	it("adds a new empty item", async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		render(
			<SchedulesContentSection
				form={baseForm()}
				onChange={onChange}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);

		await user.click(screen.getByText("Adicionar nota"));

		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ schedulesInfoItems: [""] }));
	});

	it("edits an existing item", async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		render(
			<SchedulesContentSection
				form={baseForm({ schedulesInfoItems: ["Nota original"] })}
				onChange={onChange}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);

		const input = screen.getByDisplayValue("Nota original");
		await user.type(input, "!");

		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({ schedulesInfoItems: ["Nota original!"] }),
		);
	});

	it("removes an item", async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		render(
			<SchedulesContentSection
				form={baseForm({ schedulesInfoItems: ["Primeira", "Segunda"] })}
				onChange={onChange}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);

		const removeButtons = screen.getAllByLabelText("Eliminar");
		await user.click(removeButtons[0]);

		expect(onChange).toHaveBeenCalledWith(
			expect.objectContaining({ schedulesInfoItems: ["Segunda"] }),
		);
	});

	it("reorders items with move up/down", async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		render(
			<SchedulesContentSection
				form={baseForm({ schedulesInfoItems: ["Primeira", "Segunda"] })}
				onChange={onChange}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);

		const moveDownButtons = screen.getAllByLabelText("Mover para baixo");
		await user.click(moveDownButtons[0]);

		expect(onChange).toHaveBeenCalledWith(
			expect.objectContaining({ schedulesInfoItems: ["Segunda", "Primeira"] }),
		);
	});

	it("disables move up for the first item and move down for the last item", () => {
		render(
			<SchedulesContentSection
				form={baseForm({ schedulesInfoItems: ["Única"] })}
				onChange={vi.fn()}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);

		expect(screen.getByLabelText("Mover para cima")).toBeDisabled();
		expect(screen.getByLabelText("Mover para baixo")).toBeDisabled();
	});

	it("shows the empty state when there are no items", () => {
		render(
			<SchedulesContentSection
				form={baseForm({ schedulesInfoItems: [] })}
				onChange={vi.fn()}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);

		expect(screen.getByText("Nenhuma nota adicionada.")).toBeInTheDocument();
	});
});
