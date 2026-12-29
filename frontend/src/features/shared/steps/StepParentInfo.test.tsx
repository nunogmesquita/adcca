import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CampParent } from "../campAnswers";
import { StepParentInfo } from "./StepParentInfo";

afterEach(() => {
	cleanup();
});

function renderStep(value: Partial<CampParent> = {}, onChange = vi.fn()) {
	return render(
		<StepParentInfo
			value={{ name: "", email: "", phone: "", ...value }}
			onChange={onChange}
			onBack={vi.fn()}
			onNext={vi.fn()}
		/>,
	);
}

describe("StepParentInfo", () => {
	it("should render step title", () => {
		renderStep();
		expect(screen.getByText("Dados do/a Encarregado/a de Educação")).toBeInTheDocument();
	});

	it("should disable continue when fields are empty", () => {
		renderStep();
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it("should enable continue when all fields valid", () => {
		renderStep({
			name: "Maria Silva",
			email: "maria@test.com",
			phone: "912345678",
		});
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"true",
		);
	});

	it("should disable continue when email is invalid", () => {
		renderStep({
			name: "Maria",
			email: "bad-email",
			phone: "912345678",
		});
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it.each(["invalid", "ana@exemplo.c"])("should show email error when invalid: %s", (email) => {
		renderStep({ email });
		expect(screen.getByText("Email inválido")).toBeInTheDocument();
	});

	it("reports only the field that changed, with the phone's prefix taken off", async () => {
		const onChange = vi.fn();
		renderStep({}, onChange);

		await userEvent.click(screen.getByLabelText("Telemóvel"));
		await userEvent.paste("+351 912 345 678");

		expect(onChange).toHaveBeenCalledExactlyOnceWith({ phone: "912345678" });
	});

	it("should show phone error when invalid", () => {
		renderStep({ phone: "123" });
		expect(screen.getByText("Contacto inválido (9 dígitos, começando por 9)")).toBeInTheDocument();
	});
});
