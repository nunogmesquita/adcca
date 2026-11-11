import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { DocumentList, DocumentRow } from "./DocumentRow";

afterEach(() => {
	cleanup();
});

describe("DocumentRow", () => {
	it("keeps the actions in one order: download, replace, delete", () => {
		render(
			<DocumentList>
				<DocumentRow
					title="Cartão de Cidadão"
					detail="Enviado a 02/09/2026"
					hasFile
					onDownload={vi.fn()}
					onUpload={vi.fn()}
					onDelete={vi.fn()}
				/>
			</DocumentList>,
		);

		const buttons = within(screen.getByRole("listitem")).getAllByRole("button");
		const order = ["Descarregar", "Substituir", "Eliminar"].map((name) =>
			buttons.indexOf(screen.getByRole("button", { name })),
		);
		expect(order).toEqual([0, 1, 2]);
	});

	it("offers to send a first file, and nothing to download or delete yet", () => {
		render(
			<DocumentList>
				<DocumentRow
					title="Exame médico"
					onDownload={vi.fn()}
					onUpload={vi.fn()}
					onDelete={vi.fn()}
				/>
			</DocumentList>,
		);

		expect(screen.getAllByRole("button")).toHaveLength(1);
		expect(screen.getByRole("button", { name: "Enviar" })).toBeInTheDocument();
	});

	it("only allows downloading on a read-only page", () => {
		render(
			<ReadOnlyProvider readOnly>
				<DocumentList>
					<DocumentRow
						title="Cartão de Cidadão"
						hasFile
						onDownload={vi.fn()}
						onUpload={vi.fn()}
						onDelete={vi.fn()}
					/>
				</DocumentList>
			</ReadOnlyProvider>,
		);

		expect(screen.getAllByRole("button")).toHaveLength(1);
		expect(screen.getByRole("button", { name: "Descarregar" })).toBeInTheDocument();
	});
});
