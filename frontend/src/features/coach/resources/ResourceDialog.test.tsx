import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CoachResource } from "@/api/coachResources";
import { ResourceDialog } from "./ResourceDialog";

afterEach(cleanup);

function show(onSave = vi.fn().mockResolvedValue(undefined)) {
	render(<ResourceDialog onClose={vi.fn()} onSave={onSave} />);
	return onSave;
}

async function fillCommon() {
	await userEvent.type(screen.getByRole("textbox", { name: /Título/ }), " Manual ");
	await userEvent.selectOptions(screen.getByRole("combobox", { name: /Categoria/ }), "HEALTH");
}

const submit = () => userEvent.click(screen.getByRole("button", { name: "Adicionar" }));

describe("ResourceDialog", () => {
	it("saves a link", async () => {
		const onSave = show();
		await fillCommon();
		await userEvent.type(screen.getByRole("textbox", { name: /Ligação/ }), "https://a.pt/x");
		await userEvent.type(screen.getByRole("textbox", { name: "Fonte" }), "FIFA");
		await submit();
		expect(onSave).toHaveBeenCalledWith(
			{
				title: "Manual",
				category: "HEALTH",
				kind: "LINK",
				source: "FIFA",
				url: "https://a.pt/x",
			},
			null,
		);
	});

	it("keeps a video as a link", async () => {
		const onSave = show();
		await fillCommon();
		await userEvent.click(screen.getByRole("radio", { name: "Vídeo" }));
		await userEvent.type(screen.getByRole("textbox", { name: /Ligação/ }), "https://youtu.be/a");
		await submit();
		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({ kind: "VIDEO", url: "https://youtu.be/a", source: null }),
			null,
		);
	});

	it("refuses a link that is not https", async () => {
		const onSave = show();
		await fillCommon();
		await userEvent.type(screen.getByRole("textbox", { name: /Ligação/ }), "http://a.pt");
		fireEvent.submit(screen.getByRole("button", { name: "Adicionar" }).closest("form")!);
		expect(await screen.findByText("Indique um link https válido.")).toBeInTheDocument();
		expect(onSave).not.toHaveBeenCalled();
	});

	it("takes a PDF instead of a link", async () => {
		const onSave = show();
		await fillCommon();
		await userEvent.click(screen.getByRole("radio", { name: "PDF" }));
		expect(screen.queryByRole("textbox", { name: /Ligação/ })).not.toBeInTheDocument();

		await submit();
		expect(screen.getByText("Escolha o ficheiro PDF.")).toBeInTheDocument();

		const pdf = new File(["x"], "m.pdf", { type: "application/pdf" });
		await userEvent.upload(screen.getByLabelText("Ficheiro PDF"), pdf);
		await submit();
		expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ kind: "PDF", url: null }), pdf);
	});

	it("refuses anything but a PDF, and a PDF over the limit", async () => {
		show();
		await userEvent.click(screen.getByRole("radio", { name: "PDF" }));
		const input = screen.getByLabelText("Ficheiro PDF");
		fireEvent.change(input, {
			target: { files: [new File(["x"], "a.png", { type: "image/png" })] },
		});
		expect(screen.getByText("Tipo de ficheiro não suportado. Use PDF.")).toBeInTheDocument();

		const big = new File(["x"], "b.pdf", { type: "application/pdf" });
		Object.defineProperty(big, "size", { value: 26 * 1024 * 1024 });
		fireEvent.change(input, { target: { files: [big] } });
		expect(screen.getByText("Ficheiro excede 25 MB.")).toBeInTheDocument();
	});

	describe("editing", () => {
		const base: CoachResource = {
			id: "r1",
			title: "Manual GR",
			category: "GOALKEEPER",
			kind: "LINK",
			source: "FIFA",
			url: "https://fifa.example/gr",
			authorName: "Rui",
			canManage: true,
			createdAt: "2026-10-31T10:00:00Z",
		};
		const edit = (resource: CoachResource, onSave = vi.fn().mockResolvedValue(undefined)) => {
			render(<ResourceDialog resource={resource} onClose={vi.fn()} onSave={onSave} />);
			return onSave;
		};
		const save = () => userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		it("starts from what the entry has and saves the change", async () => {
			const onSave = edit(base);
			expect(screen.getByRole("textbox", { name: /Título/ })).toHaveValue("Manual GR");
			expect(screen.getByRole("textbox", { name: /Ligação/ })).toHaveValue(
				"https://fifa.example/gr",
			);
			await userEvent.clear(screen.getByRole("textbox", { name: /Título/ }));
			await userEvent.type(screen.getByRole("textbox", { name: /Título/ }), "Manual GR 2");
			await save();
			expect(onSave).toHaveBeenCalledWith(
				{
					title: "Manual GR 2",
					category: "GOALKEEPER",
					kind: "LINK",
					source: "FIFA",
					url: "https://fifa.example/gr",
				},
				null,
			);
		});

		it("keeps a PDF's file unless another is picked", async () => {
			const onSave = edit({ ...base, kind: "PDF", url: "https://signed.example/x" });
			await save();
			expect(onSave).toHaveBeenCalledWith(
				expect.objectContaining({ kind: "PDF", url: null }),
				null,
			);
		});

		it("replaces a PDF's file", async () => {
			const onSave = edit({ ...base, kind: "PDF", url: "https://signed.example/x" });
			const pdf = new File(["x"], "novo.pdf", { type: "application/pdf" });
			await userEvent.upload(screen.getByLabelText("Substituir o ficheiro PDF (opcional)"), pdf);
			await save();
			expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ kind: "PDF" }), pdf);
		});

		it("needs a file when a link becomes a PDF", async () => {
			const onSave = edit(base);
			await userEvent.click(screen.getByRole("radio", { name: "PDF" }));
			await save();
			expect(screen.getByText("Escolha o ficheiro PDF.")).toBeInTheDocument();
			expect(onSave).not.toHaveBeenCalled();
		});
	});

	it("shows why saving failed and lets the coach try again", async () => {
		show(vi.fn().mockRejectedValue(new Error("Sem ligação")));
		await fillCommon();
		await userEvent.type(screen.getByRole("textbox", { name: /Ligação/ }), "https://a.pt");
		await submit();
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Adicionar" })).toBeEnabled();
	});
});
