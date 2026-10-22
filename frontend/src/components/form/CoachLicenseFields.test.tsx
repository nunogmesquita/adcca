import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	CoachLicenseFields,
	type CoachLicenseValue,
	tptdGradeLabel,
	uefaGradeLabel,
} from "./CoachLicenseFields";

afterEach(() => {
	cleanup();
});

const empty: CoachLicenseValue = {
	tptdNumber: "",
	tptdGrade: "",
	uefaGrade: "",
};

describe("CoachLicenseFields", () => {
	it("has a TPTD group and a UEFA group", () => {
		render(<CoachLicenseFields value={empty} onChange={() => {}} />);

		expect(screen.getByText("TPTD (cédula de treinador)")).toBeInTheDocument();
		expect(screen.getByText("Licença UEFA")).toBeInTheDocument();
		expect(screen.queryByLabelText("Válida até")).toBeNull();
	});

	it("edits each field on its own, keeping the rest", () => {
		const onChange = vi.fn();
		render(<CoachLicenseFields value={empty} onChange={onChange} />);

		fireEvent.change(screen.getByLabelText("N.º da cédula"), { target: { value: "TPTD-9" } });
		expect(onChange).toHaveBeenLastCalledWith({ ...empty, tptdNumber: "TPTD-9" });

		const [tptdGrade, uefaGrade] = screen.getAllByRole("combobox");
		fireEvent.change(tptdGrade as HTMLElement, { target: { value: "GRAU_III" } });
		expect(onChange).toHaveBeenLastCalledWith({ ...empty, tptdGrade: "GRAU_III" });

		fireEvent.change(uefaGrade as HTMLElement, { target: { value: "PRO" } });
		expect(onChange).toHaveBeenLastCalledWith({ ...empty, uefaGrade: "PRO" });
	});

	it("offers the four TPTD grades and the four UEFA grades, each with an empty choice", () => {
		render(<CoachLicenseFields value={empty} onChange={() => {}} />);

		expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
			"—",
			"Grau I",
			"Grau II",
			"Grau III",
			"Grau IV",
			"—",
			"UEFA C",
			"UEFA B",
			"UEFA A",
			"UEFA Pro",
		]);
	});

	it("shows the values as text when not editing", () => {
		render(
			<CoachLicenseFields
				editing={false}
				value={{ tptdNumber: "TPTD-9", tptdGrade: "GRAU_II", uefaGrade: "A" }}
				onChange={() => {}}
			/>,
		);

		expect(screen.getByText("TPTD-9")).toBeInTheDocument();
		expect(screen.getByText("Grau II")).toBeInTheDocument();
		expect(screen.getByText("UEFA A")).toBeInTheDocument();
		expect(screen.queryByRole("combobox")).toBeNull();
	});

	it("labels every grade", () => {
		expect(uefaGradeLabel("PRO")).toBe("UEFA Pro");
		expect(uefaGradeLabel("C")).toBe("UEFA C");
		expect(tptdGradeLabel("GRAU_IV")).toBe("Grau IV");
		expect(tptdGradeLabel("GRAU_I")).toBe("Grau I");
	});
});
