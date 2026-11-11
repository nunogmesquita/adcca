import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StagedDocuments, type StagedFiles } from "./StagedDocuments";

afterEach(() => {
	cleanup();
});

const pdf = (name = "doc.pdf") => new File(["x"], name, { type: "application/pdf" });

describe("StagedDocuments", () => {
	it("has a slot for the photo, CC, criminal record, TPTD and UEFA", () => {
		render(<StagedDocuments files={{}} onChange={() => {}} />);

		for (const label of [
			"Fotografia",
			"Cartão de Cidadão",
			"Registo Criminal",
			"Cédula de Treinador (TPTD)",
			"Licença UEFA",
		]) {
			expect(screen.getByText(label)).toBeInTheDocument();
		}
	});

	it("offers the criminal record only when it applies", () => {
		render(<StagedDocuments files={{}} onChange={() => {}} criminalRecord={false} />);

		expect(screen.queryByText("Registo Criminal")).toBeNull();
		cleanup();

		render(<StagedDocuments files={{}} onChange={() => {}} />);

		expect(screen.getByText("Registo Criminal")).toBeInTheDocument();
	});

	it("offers the Cédula Profissional only to a physio", () => {
		render(<StagedDocuments files={{}} onChange={() => {}} />);

		expect(screen.queryByText("Cédula Profissional")).toBeNull();
		cleanup();

		render(<StagedDocuments files={{}} onChange={() => {}} physio />);

		expect(screen.getByText("Cédula Profissional")).toBeInTheDocument();
	});

	it("offers the licence and security documents only to those who can have them", () => {
		render(<StagedDocuments files={{}} onChange={() => {}} licences={false} />);

		expect(screen.queryByText("Declaração de Vínculo")).toBeNull();
		expect(screen.queryByText("Diploma SBV")).toBeNull();
		cleanup();

		render(<StagedDocuments files={{}} onChange={() => {}} securityManager />);

		expect(screen.getByText("Declaração de Vínculo")).toBeInTheDocument();
		expect(screen.getByText("Diploma SBV")).toBeInTheDocument();
		expect(screen.getByText("Curso de Gestor de Segurança")).toBeInTheDocument();
	});

	it("holds a chosen file under its own slot, keeping the others", async () => {
		const onChange = vi.fn();
		const existing: StagedFiles = { PHOTO: pdf("foto.pdf") };
		render(<StagedDocuments files={existing} onChange={onChange} />);

		await userEvent.upload(screen.getByLabelText("Licença UEFA"), pdf("uefa.pdf"));

		expect(onChange).toHaveBeenCalledWith({
			PHOTO: existing.PHOTO,
			UEFA_LICENSE: expect.any(File),
		});
		expect(onChange.mock.calls[0][0].UEFA_LICENSE.name).toBe("uefa.pdf");
	});

	it("shows the chosen file's name and lets it be removed", async () => {
		const onChange = vi.fn();
		render(<StagedDocuments files={{ CITIZEN_CARD: pdf("cc.pdf") }} onChange={onChange} />);

		expect(screen.getByText("cc.pdf")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Remover" }));

		expect(onChange).toHaveBeenCalledWith({});
	});

	it("refuses a file of the wrong type, says why and holds nothing", () => {
		const onChange = vi.fn();
		render(<StagedDocuments files={{}} onChange={onChange} />);

		fireEvent.change(screen.getByLabelText("Fotografia"), {
			target: { files: [new File(["x"], "x.zip", { type: "application/zip" })] },
		});

		expect(screen.getByText(/Tipo de ficheiro não suportado/)).toBeInTheDocument();
		expect(onChange).not.toHaveBeenCalled();
	});

	it("cannot be changed while disabled", () => {
		render(<StagedDocuments disabled files={{ PHOTO: pdf() }} onChange={() => {}} />);

		expect(screen.getByRole("button", { name: "Remover" })).toBeDisabled();
		for (const button of screen.getAllByRole("button", { name: "Escolher ficheiro" })) {
			expect(button).toBeDisabled();
		}
	});
});
