import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AssociationSettings } from "@/api/settings";
import { DiscountsSection } from "./DiscountsSection";

afterEach(cleanup);

const settings = {
	siblingDiscount: 10,
	multiActivityDiscount: 20,
	coachChildDiscount: 30,
	educatorChildDiscount: 40,
	siblingMultiActivityCumulative: true,
	siblingCoachChildCumulative: false,
} as AssociationSettings;

function Harness({ onSave }: { onSave: (form: AssociationSettings) => void }) {
	const [form, setForm] = useState(settings);
	return (
		<DiscountsSection
			form={form}
			onChange={setForm}
			onSave={(event) => {
				event.preventDefault();
				onSave(form);
			}}
			loading={false}
			message={null}
		/>
	);
}

describe("DiscountsSection", () => {
	it("keeps a percentage just typed when the discounts that add up are chosen", async () => {
		const onSave = vi.fn();
		render(<Harness onSave={onSave} />);

		fireEvent.change(screen.getByLabelText("Desconto irmãos (%)"), { target: { value: "15" } });
		await userEvent.click(screen.getByRole("button", { name: "Configurar" }));
		const dialog = await screen.findByRole("dialog");
		await userEvent.click(within(dialog).getAllByRole("checkbox")[1] as HTMLElement);
		await userEvent.click(within(dialog).getByRole("button", { name: "Confirmar" }));
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(onSave).toHaveBeenCalledWith({
			...settings,
			siblingDiscount: 15,
			siblingCoachChildCumulative: true,
		});
	});

	it("turns every pair off with the one box", async () => {
		const onSave = vi.fn();
		render(<Harness onSave={onSave} />);

		await userEvent.click(screen.getByRole("checkbox"));
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(onSave.mock.calls[0]?.[0].siblingMultiActivityCumulative).toBe(false);
	});
});
