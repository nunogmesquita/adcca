import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LetterField } from "@/api/letters";
import { TemplateFieldsForm } from "./TemplateFieldsForm";

afterEach(cleanup);

const fields: LetterField[] = [
	{ key: "modalidade", label: "Modalidade", type: "TEXT" },
	{ key: "data_evento", label: "Data do evento", type: "DATE" },
	{ key: "horario", label: "Horário", type: "LONG_TEXT" },
];

describe("TemplateFieldsForm", () => {
	it("renders an input of each blank's kind", () => {
		render(
			<TemplateFieldsForm fields={fields} values={{ modalidade: "Futsal" }} onChange={vi.fn()} />,
		);

		expect(screen.getByLabelText("Modalidade")).toHaveValue("Futsal");
		expect(screen.getByLabelText("Data do evento")).toHaveAttribute("type", "date");
		expect(screen.getByLabelText("Horário").tagName).toBe("TEXTAREA");
	});

	it("reports the values with the changed one", () => {
		const onChange = vi.fn();
		render(
			<TemplateFieldsForm fields={fields} values={{ modalidade: "Futsal" }} onChange={onChange} />,
		);

		fireEvent.change(screen.getByLabelText("Horário"), { target: { value: "9h-19h" } });

		expect(onChange).toHaveBeenCalledWith({ modalidade: "Futsal", horario: "9h-19h" });
	});
});
