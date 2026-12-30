import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StagedFiles } from "@/features/admin/shared/uploadStagedDocuments";
import { COACH_DOCUMENTS } from "@/utils/coachDocuments";
import { StagedDocuments } from "./StagedDocuments";

afterEach(() => {
	cleanup();
});

const pdf = (name = "doc.pdf") => new File(["x"], name, { type: "application/pdf" });

describe("StagedDocuments", () => {
	it("has a slot for each document the coach can have", () => {
		render(<StagedDocuments documents={["PHOTO", "SBV_DIPLOMA"]} files={{}} onChange={() => {}} />);

		expect(screen.getByText("Fotografia")).toBeInTheDocument();
		expect(screen.getByText("Diploma SBV")).toBeInTheDocument();
		expect(screen.queryByText("Licença UEFA")).toBeNull();
	});

	it("holds a chosen file under its own slot, keeping the others", async () => {
		const onChange = vi.fn();
		const existing: StagedFiles = { PHOTO: pdf("foto.pdf") };
		render(<StagedDocuments documents={COACH_DOCUMENTS} files={existing} onChange={onChange} />);

		await userEvent.upload(screen.getByLabelText("Licença UEFA"), pdf("uefa.pdf"));

		expect(onChange).toHaveBeenCalledWith({
			PHOTO: existing.PHOTO,
			UEFA_LICENSE: expect.any(File),
		});
		expect(onChange.mock.calls[0]![0].UEFA_LICENSE.name).toBe("uefa.pdf");
	});

	it("shows the chosen file's name and lets it be removed", async () => {
		const onChange = vi.fn();
		render(
			<StagedDocuments
				documents={COACH_DOCUMENTS}
				files={{ CITIZEN_CARD: pdf("cc.pdf") }}
				onChange={onChange}
			/>,
		);

		expect(screen.getByText("cc.pdf")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Remover" }));

		expect(onChange).toHaveBeenCalledWith({});
	});

	it("refuses a file of the wrong type, says why and holds nothing", () => {
		const onChange = vi.fn();
		render(<StagedDocuments documents={COACH_DOCUMENTS} files={{}} onChange={onChange} />);

		fireEvent.change(screen.getByLabelText("Fotografia"), {
			target: { files: [new File(["x"], "x.zip", { type: "application/zip" })] },
		});

		expect(screen.getByText(/Tipo de ficheiro não suportado/)).toBeInTheDocument();
		expect(onChange).not.toHaveBeenCalled();
	});

	it("cannot be changed while disabled", () => {
		render(
			<StagedDocuments
				documents={COACH_DOCUMENTS}
				disabled
				files={{ PHOTO: pdf() }}
				onChange={() => {}}
			/>,
		);

		expect(screen.getByRole("button", { name: "Remover" })).toBeDisabled();
		for (const button of screen.getAllByRole("button", { name: "Escolher ficheiro" })) {
			expect(button).toBeDisabled();
		}
	});
});
