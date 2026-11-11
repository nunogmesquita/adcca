import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DocumentInfo } from "@/api/documents";
import { CoachDocuments, PersonalFields, QualificationFields } from "./CoachProfileFields";
import type { CoachProfileFormValue } from "./profileForm";

afterEach(() => {
	cleanup();
});

const value: CoachProfileFormValue = {
	fullName: "Rita Costa",
	birthDate: "1990-05-01",
	phone: "912345678",
	nif: "123456789",
	cc: "",
	ccValidity: "",
	iban: "",
	sports: ["Futsal"],
	tptdNumber: "",
	tptdGrade: "",
	uefaGrade: "",
};

describe("PersonalFields", () => {
	it("shows the values, with the email as a fixed line the coach cannot edit", () => {
		render(<PersonalFields value={value} onChange={() => {}} email="rita@adcca.pt" />);

		expect(screen.getByLabelText(/Nome completo/)).toHaveValue("Rita Costa");
		expect(screen.getByLabelText(/Telemóvel/)).toHaveValue("912345678");
		expect(screen.getByText("rita@adcca.pt")).toBeInTheDocument();
		expect(screen.queryByDisplayValue("rita@adcca.pt")).toBeNull();
	});

	it("changes one field and keeps the rest", () => {
		const onChange = vi.fn();
		render(<PersonalFields value={value} onChange={onChange} email={null} />);

		fireEvent.change(screen.getByLabelText(/Nome completo/), {
			target: { value: "Rita da Costa" },
		});

		expect(onChange).toHaveBeenCalledWith({ ...value, fullName: "Rita da Costa" });
	});

	it("keeps only digits in the phone and says when it is malformed", () => {
		const onChange = vi.fn();
		render(
			<PersonalFields value={{ ...value, phone: "12345" }} onChange={onChange} email={null} />,
		);

		expect(screen.getByText("Telemóvel inválido (9 dígitos, começando por 9)")).toBeInTheDocument();
		fireEvent.change(screen.getByLabelText(/Telemóvel/), { target: { value: "91 234-5678" } });
		expect(onChange).toHaveBeenCalledWith({ ...value, phone: "912345678" });
	});

	it("shows a dash when the coach has no email", () => {
		render(<PersonalFields value={value} onChange={() => {}} email={null} />);

		expect(screen.getByText("—")).toBeInTheDocument();
	});
});

describe("QualificationFields", () => {
	it("lets the coach pick sports from the club's list", async () => {
		const onChange = vi.fn();
		render(
			<QualificationFields
				value={value}
				onChange={onChange}
				availableSports={["Futsal", "Xadrez"]}
			/>,
		);

		await userEvent.click(screen.getByRole("button", { name: "Xadrez" }));

		expect(onChange).toHaveBeenCalledWith({ ...value, sports: ["Futsal", "Xadrez"] });
		expect(screen.getByRole("button", { name: "Futsal" })).toHaveAttribute("aria-pressed", "true");
	});

	it("says so when the club has no sports to pick from", () => {
		render(<QualificationFields value={value} onChange={() => {}} availableSports={[]} />);

		expect(screen.getByText("A ADCCA ainda não tem modalidades registadas.")).toBeInTheDocument();
	});

	it("shows the licence only to coaches who train Futsal", () => {
		const { rerender } = render(
			<QualificationFields value={value} onChange={() => {}} availableSports={[]} />,
		);
		expect(screen.getByLabelText("N.º da cédula")).toBeInTheDocument();

		rerender(
			<QualificationFields
				value={{ ...value, sports: ["Xadrez"] }}
				onChange={() => {}}
				availableSports={[]}
			/>,
		);
		expect(screen.queryByLabelText("N.º da cédula")).toBeNull();
	});

	it("asks before taking Futsal off a coach who has licence data, then clears it", async () => {
		const onChange = vi.fn();
		render(
			<QualificationFields
				value={{ ...value, tptdNumber: "TPTD-1", tptdGrade: "GRAU_II", uefaGrade: "B" }}
				onChange={onChange}
				availableSports={["Futsal", "Xadrez"]}
			/>,
		);

		await userEvent.click(screen.getByRole("button", { name: "Futsal" }));
		expect(onChange).not.toHaveBeenCalled();
		expect(screen.getByText(/documentos TPTD e UEFA/)).toBeInTheDocument();

		await userEvent.click(screen.getByRole("button", { name: "Remover Futsal" }));
		expect(onChange).toHaveBeenCalledWith(
			expect.objectContaining({ sports: [], tptdNumber: "", tptdGrade: "", uefaGrade: "" }),
		);
	});

	it("also asks when only a licence document is on file, and keeps Futsal on cancel", async () => {
		const onChange = vi.fn();
		render(
			<QualificationFields
				value={value}
				onChange={onChange}
				availableSports={["Futsal"]}
				licenceDocuments
			/>,
		);

		await userEvent.click(screen.getByRole("button", { name: "Futsal" }));
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(onChange).not.toHaveBeenCalled();
	});

	it("takes Futsal off without asking when there is nothing to lose", async () => {
		const onChange = vi.fn();
		render(
			<QualificationFields
				value={{ ...value, tptdNumber: "", tptdGrade: "", uefaGrade: "" }}
				onChange={onChange}
				availableSports={["Futsal"]}
			/>,
		);

		await userEvent.click(screen.getByRole("button", { name: "Futsal" }));

		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ sports: [] }));
	});

	it("edits the licence", () => {
		const onChange = vi.fn();
		render(<QualificationFields value={value} onChange={onChange} availableSports={[]} />);

		fireEvent.change(screen.getByLabelText("N.º da cédula"), {
			target: { value: "TPTD-1" },
		});

		expect(onChange).toHaveBeenCalledWith({ ...value, tptdNumber: "TPTD-1" });
	});
});

describe("CoachDocuments", () => {
	const doc: DocumentInfo = {
		id: "d1",
		entityType: "COACH",
		entityId: "c1",
		docType: "CRIMINAL_RECORD",
		fileName: "registo.pdf",
		contentType: "application/pdf",
		fileSize: 10,
		downloadUrl: "https://s3.example.com/registo.pdf",
		uploadedAt: "2026-01-01T00:00:00Z",
	};

	it("has a slot for the photo and each document, filled where a file exists", () => {
		render(<CoachDocuments coachId="c1" documents={[doc]} licences onUploaded={() => {}} />);

		for (const label of [
			"Fotografia",
			"Cartão de Cidadão",
			"Cédula de treinador (TPTD)",
			"Licença UEFA",
			"Registo criminal",
		]) {
			expect(screen.getByText(label)).toBeInTheDocument();
		}
		expect(screen.getByText(/registo\.pdf/)).toBeInTheDocument();
	});

	it("leaves out the TPTD and UEFA slots for a coach without licences", () => {
		render(
			<CoachDocuments coachId="c1" documents={[doc]} licences={false} onUploaded={() => {}} />,
		);

		expect(screen.getByText("Fotografia")).toBeInTheDocument();
		expect(screen.queryByText("Cédula de treinador (TPTD)")).toBeNull();
		expect(screen.queryByText("Licença UEFA")).toBeNull();
	});

	it("shows the security slots only to a Gestor de Segurança", () => {
		const props = { coachId: "c1", documents: [], licences: false, onUploaded: () => {} };
		render(<CoachDocuments {...props} />);
		expect(screen.queryByText("Diploma SBV")).toBeNull();
		cleanup();

		render(<CoachDocuments {...props} securityManager />);
		expect(screen.getByText("Diploma SBV")).toBeInTheDocument();
		expect(screen.getByText("Curso de Gestor de Segurança")).toBeInTheDocument();
	});

	it("lets a file be replaced but never deleted", () => {
		render(<CoachDocuments coachId="c1" documents={[doc]} licences onUploaded={() => {}} />);

		expect(screen.getByText("Substituir")).toBeInTheDocument();
		expect(screen.queryByText("Eliminar")).toBeNull();
	});
});
