import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { EmailField, NifField, PhoneField, ZipCodeField } from "./CheckedFields";

afterEach(cleanup);

type CheckedField = typeof NifField;

function show(Checked: CheckedField, label?: string) {
	function Form() {
		const [value, setValue] = useState("");
		return <Checked value={value} onChange={setValue} label={label} />;
	}
	render(<Form />);
}

const type = (label: string, value: string) =>
	fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("the fields that check themselves", () => {
	it.each<[string, CheckedField, string, string, string, string, string]>([
		["NIF", NifField, "NIF", "123456788", "NIF inválido", "501 442 600", "501442600"],
		[
			"phone",
			PhoneField,
			"Telemóvel",
			"212345678",
			"Contacto inválido (9 dígitos, começando por 9)",
			"+351 912 345 678",
			"912345678",
		],
		["email", EmailField, "Email", "ana@", "Email inválido", "ana@example.pt", "ana@example.pt"],
		[
			"postal code",
			ZipCodeField,
			"Código postal",
			"4780",
			"Código postal inválido (formato: 0000-000)",
			"4780035",
			"4780-035",
		],
	])(
		"%s: says what is wrong, and tidies what is typed",
		(_, Checked, label, wrong, error, typed, kept) => {
			show(Checked);

			type(label, wrong);
			expect(screen.getByText(error)).toBeInTheDocument();

			type(label, typed);
			expect(screen.getByLabelText(label)).toHaveValue(kept);
			expect(screen.queryByText(error)).toBeNull();
		},
	);

	it("takes another label", () => {
		show(PhoneField, "Telemóvel da atleta");
		expect(screen.getByLabelText("Telemóvel da atleta")).toHaveAttribute("type", "tel");
	});
});
