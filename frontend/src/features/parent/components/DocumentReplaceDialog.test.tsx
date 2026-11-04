import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentReplaceDialog } from "./DocumentReplaceDialog";

vi.mock("@/api/parentPortal", () => ({
	replacePortalDocument: vi.fn().mockResolvedValue(undefined),
}));

afterEach(cleanup);

describe("DocumentReplaceDialog", () => {
	it("needs the new card's expiry date before sending", () => {
		render(
			<DocumentReplaceDialog
				athleteId="a"
				childName="Tomás"
				docType="CITIZEN_CARD"
				onClose={vi.fn()}
				onSaved={vi.fn()}
			/>,
		);
		const file = new File(["x"], "cc.jpg", { type: "image/jpeg" });
		fireEvent.change(screen.getByLabelText(/Ficheiro/), { target: { files: [file] } });

		expect(screen.getByRole("button", { name: "Enviar" })).toBeDisabled();

		fireEvent.change(screen.getByLabelText(/Validade do novo cartão/), {
			target: { value: "2031-05-01" },
		});
		expect(screen.getByRole("button", { name: "Enviar" })).toBeEnabled();
	});

	it("sends a photo with just the file", () => {
		render(
			<DocumentReplaceDialog
				athleteId="a"
				childName="Tomás"
				docType="PHOTO"
				onClose={vi.fn()}
				onSaved={vi.fn()}
			/>,
		);
		fireEvent.change(screen.getByLabelText(/Ficheiro/), {
			target: { files: [new File(["x"], "f.png", { type: "image/png" })] },
		});

		expect(screen.queryByLabelText(/Validade/)).not.toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Enviar" })).toBeEnabled();
	});
});
