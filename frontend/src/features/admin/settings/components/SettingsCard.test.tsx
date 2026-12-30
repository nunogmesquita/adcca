import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SettingsCard } from "./SettingsCard";

function show(props: Partial<React.ComponentProps<typeof SettingsCard>> = {}) {
	const onSave = vi.fn((e: React.SyntheticEvent) => e.preventDefault());
	render(
		<SettingsCard title="Descontos" onSave={onSave} loading={false} message={null} {...props}>
			<input aria-label="Irmãos" />
		</SettingsCard>,
	);
	return onSave;
}

describe("SettingsCard", () => {
	it("saves the fields it holds", () => {
		const onSave = show();
		fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
		expect(onSave).toHaveBeenCalled();
		expect(screen.getByRole("heading", { name: "Descontos" })).toBeInTheDocument();
	});

	it("says how the last save went, and waits during one", () => {
		show({ loading: true, message: { ok: false, text: "Não foi possível guardar." } });
		expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível guardar.");
		expect(screen.getByRole("button", { name: "A guardar..." })).toBeDisabled();
	});
});
