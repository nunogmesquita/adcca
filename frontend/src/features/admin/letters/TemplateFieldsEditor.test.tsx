import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LetterField } from "@/api/letters";
import { TemplateFieldsEditor } from "./TemplateFieldsEditor";

afterEach(cleanup);

const fields: LetterField[] = [{ key: "data_evento", label: "Data do evento", type: "TEXT" }];

describe("TemplateFieldsEditor", () => {
	it("says when the text has no blanks", () => {
		render(<TemplateFieldsEditor fields={[]} onChange={vi.fn()} />);

		expect(screen.getByText("Ainda não há campos.")).toBeInTheDocument();
	});

	it("changes a blank's kind", () => {
		const onChange = vi.fn();
		render(<TemplateFieldsEditor fields={fields} onChange={onChange} />);

		fireEvent.change(screen.getByRole("combobox", { name: /^Tipo/ }), {
			target: { value: "DATE" },
		});

		expect(onChange).toHaveBeenCalledWith([
			{ key: "data_evento", label: "Data do evento", type: "DATE" },
		]);
	});

	it("changes a blank's label", () => {
		const onChange = vi.fn();
		render(<TemplateFieldsEditor fields={fields} onChange={onChange} />);

		fireEvent.change(screen.getByLabelText("Etiqueta"), { target: { value: "Dia" } });

		expect(onChange).toHaveBeenCalledWith([{ key: "data_evento", label: "Dia", type: "TEXT" }]);
	});
});
