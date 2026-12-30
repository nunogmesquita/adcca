import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type IdDocumentDraft, idDocumentOnFile, NO_ID_DOCUMENT } from "@/utils/idDocuments";
import { IdDocumentFields } from "./IdDocumentFields";

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2026/2027", endDate: "2099-07-31", loading: false }),
}));

afterEach(cleanup);

function Harness({ onFile = NO_ID_DOCUMENT }: { onFile?: IdDocumentDraft }) {
	const [value, setValue] = useState(onFile);
	return (
		<IdDocumentFields
			name="doc"
			value={value}
			onChange={(change) => setValue((now) => ({ ...now, ...change }))}
			original={idDocumentOnFile(onFile)}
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
		render(<Harness onFile={{ ...NO_ID_DOCUMENT, cc: "12345678 9ZZ2" }} />);
		expect(screen.queryByText("N.º do Cartão de Cidadão inválido")).not.toBeInTheDocument();
	});

	it("keeps the validity, and says when the document is out of date", () => {
		render(<Harness onFile={{ ...NO_ID_DOCUMENT, ccValidity: "2000-01-01" }} />);
		expect(screen.getByRole("status")).toHaveTextContent("já expirou");

		const validity = screen.getByLabelText("Validade do documento");
		fireEvent.change(validity, { target: { value: "2100-05-20" } });

		expect(validity).toHaveValue("2100-05-20");
		expect(screen.queryByRole("status")).toBeNull();
	});

	it("reads as the document's name, number and validity when not editing", () => {
		render(
			<IdDocumentFields
				name="doc"
				value={{ idDocumentType: "RESIDENCE_PERMIT", cc: "R0583921", ccValidity: "2000-01-01" }}
				onChange={vi.fn()}
				editing={false}
			/>,
		);
		for (const text of ["Título de Residência", "R0583921", "01/01/2000"]) {
			expect(screen.getByText(text)).toBeInTheDocument();
		}
		expect(screen.queryByRole("status")).toBeNull();
	});
});
