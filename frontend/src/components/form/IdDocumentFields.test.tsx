import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { IdDocumentType, IdDocumentValue } from "@/utils/idDocuments";
import { IdDocumentFields } from "./IdDocumentFields";

afterEach(cleanup);

function Harness({ original }: { original?: IdDocumentValue }) {
	const [type, setType] = useState<IdDocumentType>(original?.type ?? "CITIZEN_CARD");
	const [number, setNumber] = useState(original?.number ?? "");
	return (
		<IdDocumentFields
			name="doc"
			type={type}
			number={number}
			onTypeChange={setType}
			onNumberChange={setNumber}
			original={original}
		/>
	);
}

describe("IdDocumentFields", () => {
	it("starts on the Cartão de Cidadão and relabels the number for the chosen document", async () => {
		render(<Harness />);
		expect(screen.getByRole("radio", { name: "Cartão de Cidadão" })).toBeChecked();
		expect(screen.getByLabelText("N.º do Cartão de Cidadão")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("radio", { name: "Passaporte" }));
		expect(screen.getByLabelText("N.º do Passaporte")).toBeInTheDocument();
	});

	it("keeps a passport number upper case without spaces, and flags a short one", async () => {
		render(<Harness />);
		await userEvent.click(screen.getByRole("radio", { name: "Passaporte" }));
		const input = screen.getByLabelText("N.º do Passaporte");
		await userEvent.type(input, "ab 12");
		expect(input).toHaveValue("AB12");
		expect(screen.getByText(/N.º do Passaporte inválido/)).toBeInTheDocument();
		await userEvent.type(input, "3456");
		expect(screen.queryByText(/N.º do Passaporte inválido/)).not.toBeInTheDocument();
	});

	it("holds a new CC to its check digit but not one already on file", async () => {
		const { unmount } = render(<Harness />);
		await userEvent.type(screen.getByLabelText("N.º do Cartão de Cidadão"), "12345678 9ZZ2");
		expect(screen.getByText("N.º do Cartão de Cidadão inválido")).toBeInTheDocument();
		unmount();
		render(<Harness original={{ type: "CITIZEN_CARD", number: "12345678 9ZZ2" }} />);
		expect(screen.queryByText("N.º do Cartão de Cidadão inválido")).not.toBeInTheDocument();
	});

	it("reads as the document's name and number when not editing", () => {
		render(
			<IdDocumentFields
				name="doc"
				type="RESIDENCE_PERMIT"
				number="R0583921"
				onTypeChange={vi.fn()}
				onNumberChange={vi.fn()}
				editing={false}
			/>,
		);
		expect(screen.getByText("Título de Residência")).toBeInTheDocument();
		expect(screen.getByText("R0583921")).toBeInTheDocument();
	});
});
