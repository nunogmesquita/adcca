import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getParentVerificationToken, setParentVerificationToken } from "@/api/parentVerification";
import { AthletePicker, activeAthletes } from "./AthletePicker";

afterEach(cleanup);

function renderWithRouter(ui: ReactElement) {
	return render(<MemoryRouter>{ui}</MemoryRouter>);
}

const ana = { id: "a", name: "Ana", birthDate: "2014-01-01" };
const rui = { id: "r", name: "Rui", birthDate: "2012-05-05", archived: true };

describe("AthletePicker", () => {
	it("tags an archived child, who can still be picked to renew", async () => {
		const onSelect = vi.fn();
		renderWithRouter(
			<AthletePicker athletes={[ana, rui]} onSelect={onSelect} onChangeEmail={vi.fn()} />,
		);

		expect(screen.getByText("Inativo/a")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: /Rui/ }));
		expect(onSelect).toHaveBeenCalledWith("r");
	});

	it("says so when no athlete was found", () => {
		renderWithRouter(<AthletePicker athletes={[]} onSelect={vi.fn()} onChangeEmail={vi.fn()} />);

		expect(screen.getByText(/Não encontrámos atletas/)).toBeInTheDocument();
	});

	it("forgets the verification to use another email", async () => {
		setParentVerificationToken("tok", 20);
		const onChangeEmail = vi.fn();
		renderWithRouter(
			<AthletePicker athletes={[ana]} onSelect={vi.fn()} onChangeEmail={onChangeEmail} />,
		);

		await userEvent.click(screen.getByRole("button", { name: "Usar outro email" }));

		expect(getParentVerificationToken()).toBeUndefined();
		expect(onChangeEmail).toHaveBeenCalledOnce();
	});

	it("leaves archived children out of flows other than renewal", () => {
		expect(activeAthletes([ana, rui])).toEqual([ana]);
	});
});
