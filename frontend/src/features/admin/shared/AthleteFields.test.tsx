import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AthleteFields } from "./AthleteFields";
import { type AthleteValues, EMPTY_ATHLETE } from "./personValues";

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2026/2027", endDate: "2099-07-31", loading: false }),
}));

afterEach(cleanup);

const athlete: AthleteValues = {
	...EMPTY_ATHLETE,
	name: "Tomás Silva",
	birthDate: "2016-02-14",
	gender: "M",
	schoolYear: "ANO_5",
	nif: "999888773",
	address: "Rua das Flores 12",
	isCaldinhasStudent: true,
};

describe("AthleteFields", () => {
	it("shows a record's data without anything to edit", () => {
		render(<AthleteFields value={athlete} />);

		for (const text of ["Tomás Silva", "14/02/2016", "Masculino", "5.º Ano", "999888773"]) {
			expect(screen.getByText(text)).toBeInTheDocument();
		}
		expect(screen.queryByRole("textbox")).toBeNull();
		expect(screen.queryByRole("checkbox")).toBeNull();
	});

	it("leaves out for a coach what coaches are not shown", () => {
		render(<AthleteFields value={athlete} forCoach />);

		expect(screen.getByText("Rua das Flores 12")).toBeInTheDocument();
		for (const label of ["NIF", "Tipo de documento", "Validade do documento", /educador/]) {
			expect(screen.queryByText(label)).toBeNull();
		}
	});

	it("passes each change with the rest as it was", async () => {
		const onChange = vi.fn();
		render(<AthleteFields value={athlete} onChange={onChange} />);

		await userEvent.selectOptions(screen.getByLabelText(/^Género/), "F");
		expect(onChange).toHaveBeenLastCalledWith({ ...athlete, gender: "F" });
		await userEvent.selectOptions(screen.getByLabelText(/^Ano escolar/), "— Sem ano escolar —");
		expect(onChange).toHaveBeenLastCalledWith({ ...athlete, schoolYear: "" });
		await userEvent.click(screen.getByRole("radio", { name: "Passaporte" }));
		expect(onChange).toHaveBeenLastCalledWith({ ...athlete, idDocumentType: "PASSPORT" });
	});

	it("asks about the educator only when the form does", () => {
		render(<AthleteFields value={{ ...athlete, isEducatorChild: undefined }} onChange={vi.fn()} />);

		expect(screen.queryByLabelText(/educador/)).toBeNull();
	});

	it("asks for the image consent only when the form does, unticked while unanswered", async () => {
		const onChange = vi.fn();
		const { rerender } = render(<AthleteFields value={athlete} onChange={onChange} />);
		expect(screen.queryByLabelText("Autorização de imagem")).toBeNull();

		const unanswered = { ...athlete, imageConsent: null };
		rerender(<AthleteFields value={unanswered} onChange={onChange} />);
		const box = screen.getByLabelText("Autorização de imagem");
		expect(box).not.toBeChecked();
		await userEvent.click(box);

		expect(onChange).toHaveBeenCalledWith({ ...athlete, imageConsent: true });
	});
});
