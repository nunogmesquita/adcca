import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { todayIso } from "@/utils/dateUtils";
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
	tptdValidity: "",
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

	it("edits the TPTD validity", () => {
		const onChange = vi.fn();
		render(<CoachLicenseFields value={empty} onChange={onChange} />);

		fireEvent.change(screen.getByLabelText("Validade da cédula"), {
			target: { value: "2030-06-30" },
		});

		expect(onChange).toHaveBeenLastCalledWith({ ...empty, tptdValidity: "2030-06-30" });
	});

	it("marks a TPTD whose validity has passed, and not one that ends today", () => {
		const { rerender } = render(
			<CoachLicenseFields value={{ ...empty, tptdValidity: "2020-01-01" }} onChange={() => {}} />,
		);
		expect(screen.getByText("Expirada")).toBeInTheDocument();

		rerender(
			<CoachLicenseFields value={{ ...empty, tptdValidity: todayIso() }} onChange={() => {}} />,
		);
		expect(screen.queryByText("Expirada")).toBeNull();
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
				value={{ tptdNumber: "TPTD-9", tptdGrade: "GRAU_II", tptdValidity: "", uefaGrade: "A" }}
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
