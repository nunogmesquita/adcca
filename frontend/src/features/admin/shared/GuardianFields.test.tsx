import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GuardianFields } from "./GuardianFields";
import { EMPTY_GUARDIAN, type GuardianValues } from "./personValues";

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2026/2027", endDate: "2099-07-31", loading: false }),
}));

afterEach(cleanup);

const guardian: GuardianValues = {
	...EMPTY_GUARDIAN,
	name: "Rui Silva",
	email: "rui@test.com",
	phone: "912345678",
	nif: "501442600",
	relation: "PAI",
	whatsAppConsent: true,
};

describe("GuardianFields", () => {
	it("shows a record's data without anything to edit", () => {
		render(<GuardianFields value={guardian} />);

		for (const text of ["Rui Silva", "rui@test.com", "912345678", "Pai", "501442600", "Sim"]) {
			expect(screen.getByText(text)).toBeInTheDocument();
		}
		expect(screen.queryByRole("textbox")).toBeNull();
	});

	it("leaves out for a coach what coaches are not shown", () => {
		render(<GuardianFields value={guardian} forCoach />);

		expect(screen.getByText("Consentimento WhatsApp")).toBeInTheDocument();
		for (const label of ["NIF", "Tipo de documento", "Validade do documento"]) {
			expect(screen.queryByText(label)).toBeNull();
		}
	});

	it("passes each change with the rest as it was", async () => {
		const onChange = vi.fn();
		render(<GuardianFields value={guardian} onChange={onChange} />);

		await userEvent.selectOptions(screen.getByLabelText(/^Parentesco/), "MAE");
		expect(onChange).toHaveBeenLastCalledWith({ ...guardian, relation: "MAE" });
		await userEvent.click(screen.getByLabelText("Consentimento WhatsApp"));
		expect(onChange).toHaveBeenLastCalledWith({ ...guardian, whatsAppConsent: false });
	});

	it("asks only for the contacts of someone added on the spot", () => {
		render(<GuardianFields value={EMPTY_GUARDIAN} onChange={vi.fn()} contactOnly />);

		expect(screen.getAllByRole("textbox")).toHaveLength(3);
		expect(screen.getByLabelText(/^Parentesco/)).toBeInTheDocument();
		expect(screen.queryByRole("checkbox")).toBeNull();
	});

	it("asks for the phone only where it is needed", () => {
		const { rerender } = render(<GuardianFields value={guardian} onChange={vi.fn()} />);
		expect(screen.getByLabelText(/^Telemóvel/)).not.toBeRequired();

		rerender(<GuardianFields value={guardian} onChange={vi.fn()} phoneRequired />);
		expect(screen.getByLabelText(/^Telemóvel/)).toBeRequired();
	});
});
