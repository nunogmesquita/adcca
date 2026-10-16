import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoachLicenseFields, type CoachLicenseValue, uefaGradeLabel } from "./CoachLicenseFields";

afterEach(() => {
	cleanup();
});

const empty: CoachLicenseValue = {
	tptdNumber: "",
	tptdValidUntil: "",
	uefaGrade: "",
	uefaValidUntil: "",
};

describe("CoachLicenseFields", () => {
	it("has a TPTD group and a UEFA group", () => {
		render(<CoachLicenseFields value={empty} onChange={() => {}} />);

		expect(screen.getByText("TPTD (cédula de treinador)")).toBeInTheDocument();
		expect(screen.getByText("Licença UEFA")).toBeInTheDocument();
		expect(screen.getAllByLabelText("Válida até")).toHaveLength(2);
	});

	it("edits each field on its own, keeping the rest", () => {
		const onChange = vi.fn();
		render(<CoachLicenseFields value={empty} onChange={onChange} />);

		fireEvent.change(screen.getByLabelText("N.º da cédula"), { target: { value: "TPTD-9" } });
		expect(onChange).toHaveBeenLastCalledWith({ ...empty, tptdNumber: "TPTD-9" });

		const [tptdDate, uefaDate] = screen.getAllByLabelText("Válida até");
		fireEvent.change(tptdDate as HTMLElement, { target: { value: "2027-06-30" } });
		expect(onChange).toHaveBeenLastCalledWith({ ...empty, tptdValidUntil: "2027-06-30" });

		fireEvent.change(screen.getByRole("combobox"), { target: { value: "PRO" } });
		expect(onChange).toHaveBeenLastCalledWith({ ...empty, uefaGrade: "PRO" });

		fireEvent.change(uefaDate as HTMLElement, { target: { value: "2028-01-31" } });
		expect(onChange).toHaveBeenLastCalledWith({ ...empty, uefaValidUntil: "2028-01-31" });
	});

	it("offers the four UEFA grades and an empty choice", () => {
		render(<CoachLicenseFields value={empty} onChange={() => {}} />);

		expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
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
				value={{
					tptdNumber: "TPTD-9",
					tptdValidUntil: "2027-06-30",
					uefaGrade: "A",
					uefaValidUntil: "2028-01-31",
				}}
				onChange={() => {}}
			/>,
		);

		expect(screen.getByText("TPTD-9")).toBeInTheDocument();
		expect(screen.getByText("UEFA A")).toBeInTheDocument();
		expect(screen.getByText("30/06/2027")).toBeInTheDocument();
		expect(screen.getByText("31/01/2028")).toBeInTheDocument();
		expect(screen.queryByRole("combobox")).toBeNull();
	});

	it("labels every grade", () => {
		expect(uefaGradeLabel("PRO")).toBe("UEFA Pro");
		expect(uefaGradeLabel("C")).toBe("UEFA C");
	});
});
