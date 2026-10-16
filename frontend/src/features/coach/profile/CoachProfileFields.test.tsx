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
	givenName: "Rita",
	familyName: "Costa",
	birthDate: "1990-05-01",
	phone: "912345678",
	nif: "123456789",
	cc: "",
	ccValidity: "",
	sports: ["Futsal"],
	tptdNumber: "",
	tptdValidUntil: "",
	uefaGrade: "",
	uefaValidUntil: "",
};

describe("PersonalFields", () => {
	it("shows the values, with the email as a fixed line the coach cannot edit", () => {
		render(<PersonalFields value={value} onChange={() => {}} email="rita@adcca.pt" />);

		expect(screen.getByLabelText(/Nome próprio/)).toHaveValue("Rita");
		expect(screen.getByLabelText(/Apelido/)).toHaveValue("Costa");
		expect(screen.getByLabelText(/Telemóvel/)).toHaveValue("912345678");
		expect(screen.getByText("rita@adcca.pt")).toBeInTheDocument();
		expect(screen.queryByDisplayValue("rita@adcca.pt")).toBeNull();
	});

	it("changes one field and keeps the rest", () => {
		const onChange = vi.fn();
		render(<PersonalFields value={value} onChange={onChange} email={null} />);

		fireEvent.change(screen.getByLabelText(/Apelido/), { target: { value: "da Costa" } });

		expect(onChange).toHaveBeenCalledWith({ ...value, familyName: "da Costa" });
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
		render(<CoachDocuments coachId="c1" documents={[doc]} onUploaded={() => {}} />);

		for (const label of [
			"Fotografia",
			"Cartão de Cidadão",
			"Cédula de treinador (TPTD)",
			"Licença UEFA",
			"Registo criminal",
		]) {
			expect(screen.getByText(label)).toBeInTheDocument();
		}
		expect(screen.getByText("registo.pdf")).toBeInTheDocument();
	});

	it("lets a file be replaced but never deleted", () => {
		render(<CoachDocuments coachId="c1" documents={[doc]} onUploaded={() => {}} />);

		expect(screen.getByText("Substituir")).toBeInTheDocument();
		expect(screen.queryByText("Eliminar")).toBeNull();
	});
});
