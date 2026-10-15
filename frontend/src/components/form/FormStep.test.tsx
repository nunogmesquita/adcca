import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FormField } from "./FormField";
import { FormStep } from "./FormStep";
import { NavButtons } from "./NavButtons";

afterEach(() => {
	cleanup();
});

function NameStep({ onNext }: { onNext: () => void }) {
	const [name, setName] = useState("");
	const [nif, setNif] = useState("");
	return (
		<FormStep title="Dados do atleta">
			<FormField label="Nome" missing={!name.trim()}>
				{(control) => (
					<input
						{...control}
						className="form-input"
						value={name}
						onChange={(e) => setName(e.target.value)}
					/>
				)}
			</FormField>
			<FormField
				label="NIF"
				optional
				hint="9 algarismos"
				error={nif && nif.length !== 9 ? "NIF inválido." : null}
			>
				{(control) => (
					<input
						{...control}
						className="form-input"
						value={nif}
						onChange={(e) => setNif(e.target.value)}
					/>
				)}
			</FormField>
			<NavButtons
				onBack={() => {}}
				onNext={onNext}
				canProceed={Boolean(name.trim()) && (!nif || nif.length === 9)}
			/>
		</FormStep>
	);
}

describe("FormStep, FormField and NavButtons", () => {
	it("labels fields, marks optional ones and wires hints", () => {
		render(<NameStep onNext={vi.fn()} />);

		expect(screen.getByLabelText("Nome")).toBeRequired();
		const nif = screen.getByLabelText("NIF (opcional)");
		expect(nif).not.toBeRequired();
		expect(nif).toHaveAccessibleDescription("9 algarismos");
	});

	it("keeps an empty step quiet until the visitor tries to continue", async () => {
		const user = userEvent.setup();
		const onNext = vi.fn();
		render(<NameStep onNext={onNext} />);

		expect(screen.queryByRole("alert")).toBeNull();
		expect(screen.getByLabelText("Nome")).not.toHaveAttribute("aria-invalid");

		await user.click(screen.getByRole("button", { name: /Continuar/ }));

		expect(onNext).not.toHaveBeenCalled();
		expect(screen.getByRole("alert")).toHaveTextContent("Falta preencher");
		expect(screen.getByLabelText("Nome")).toHaveAttribute("aria-invalid", "true");
		expect(screen.getByLabelText("Nome")).toHaveAccessibleDescription("Preenche este campo.");
	});

	it("shows format errors straight away and continues once everything is valid", async () => {
		const user = userEvent.setup();
		const onNext = vi.fn();
		render(<NameStep onNext={onNext} />);

		await user.type(screen.getByLabelText("NIF (opcional)"), "123");
		expect(screen.getByText("NIF inválido.")).toBeInTheDocument();

		await user.clear(screen.getByLabelText("NIF (opcional)"));
		await user.type(screen.getByLabelText("Nome"), "Rita");
		await user.click(screen.getByRole("button", { name: /Continuar/ }));
		expect(onNext).toHaveBeenCalledOnce();
	});
});
