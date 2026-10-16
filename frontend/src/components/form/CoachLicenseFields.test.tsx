import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	CoachLicenseFields,
	type CoachLicenseValue,
	licenseLevelLabel,
} from "./CoachLicenseFields";

afterEach(() => {
	cleanup();
});

const empty: CoachLicenseValue = { licenseNumber: "", licenseLevel: "", licenseValidUntil: "" };

describe("CoachLicenseFields", () => {
	it("edits number, grade and validity one at a time, keeping the rest", () => {
		const onChange = vi.fn();
		render(<CoachLicenseFields value={empty} onChange={onChange} />);

		fireEvent.change(screen.getByLabelText("N.º da cédula de treinador"), {
			target: { value: "TPTD-9" },
		});
		expect(onChange).toHaveBeenLastCalledWith({ ...empty, licenseNumber: "TPTD-9" });

		fireEvent.change(screen.getByRole("combobox"), { target: { value: "GRAU_III" } });
		expect(onChange).toHaveBeenLastCalledWith({ ...empty, licenseLevel: "GRAU_III" });

		fireEvent.change(screen.getByLabelText("Válida até"), { target: { value: "2027-06-30" } });
		expect(onChange).toHaveBeenLastCalledWith({ ...empty, licenseValidUntil: "2027-06-30" });
	});

	it("offers the four grades and an empty choice", () => {
		render(<CoachLicenseFields value={empty} onChange={() => {}} />);

		expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
			"—",
			"Grau I",
			"Grau II",
			"Grau III",
			"Grau IV",
		]);
	});

	it("shows the values as text when not editing", () => {
		render(
			<CoachLicenseFields
				editing={false}
				value={{
					licenseNumber: "TPTD-9",
					licenseLevel: "GRAU_II",
					licenseValidUntil: "2027-06-30",
				}}
				onChange={() => {}}
			/>,
		);

		expect(screen.getByText("TPTD-9")).toBeInTheDocument();
		expect(screen.getByText("Grau II")).toBeInTheDocument();
		expect(screen.getByText("30/06/2027")).toBeInTheDocument();
		expect(screen.queryByRole("combobox")).toBeNull();
	});

	it("labels every grade", () => {
		expect(licenseLevelLabel("GRAU_IV")).toBe("Grau IV");
	});
});
