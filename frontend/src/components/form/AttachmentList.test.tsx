import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AttachmentList } from "./AttachmentList";

afterEach(cleanup);

const pdf = new File(["x"], "fatura.pdf", { type: "application/pdf" });

function renderList(overrides: Partial<Parameters<typeof AttachmentList>[0]> = {}) {
	const onAdd = vi.fn();
	const onRemove = vi.fn();
	render(<AttachmentList items={[]} max={2} onAdd={onAdd} onRemove={onRemove} {...overrides} />);
	return { onAdd, onRemove };
}

describe("AttachmentList", () => {
	it("says when nothing is attached", () => {
		renderList();

		expect(screen.getByText("Sem fatura anexada.")).toBeInTheDocument();
	});

	it("links a stored file and shows a held one as plain text", () => {
		renderList({
			items: [
				{ id: "1", name: "a.pdf", href: "https://s3.example.com/a" },
				{ id: "2", name: "b.pdf" },
			],
			max: 5,
		});

		expect(screen.getByRole("link", { name: "a.pdf" })).toHaveAttribute(
			"href",
			"https://s3.example.com/a",
		);
		expect(screen.queryByRole("link", { name: "b.pdf" })).not.toBeInTheDocument();
		expect(screen.getByText("b.pdf")).toBeInTheDocument();
	});

	it("hands over a picked file", async () => {
		const { onAdd } = renderList();

		await userEvent.upload(screen.getByLabelText("Anexar fatura"), pdf);

		expect(onAdd).toHaveBeenCalledWith(pdf);
	});

	it("refuses a file of the wrong kind with the reason", async () => {
		const { onAdd } = renderList();

		await userEvent.upload(
			screen.getByLabelText("Anexar fatura"),
			new File(["x"], "a.zip", { type: "application/zip" }),
			{ applyAccept: false },
		);

		expect(onAdd).not.toHaveBeenCalled();
		expect(screen.getByText(/Tipo de ficheiro não suportado/)).toBeInTheDocument();
	});

	it("offers no more once the limit is reached", () => {
		renderList({
			items: [
				{ id: "1", name: "a.pdf" },
				{ id: "2", name: "b.pdf" },
			],
		});

		expect(screen.queryByRole("button", { name: "Anexar fatura" })).not.toBeInTheDocument();
		expect(screen.getByText("Limite de 2 ficheiros atingido.")).toBeInTheDocument();
	});

	it("removes a file only after confirming", async () => {
		const { onRemove } = renderList({ items: [{ id: "1", name: "a.pdf" }] });

		await userEvent.click(screen.getByRole("button", { name: /a\.pdf/ }));
		expect(onRemove).not.toHaveBeenCalled();
		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));

		expect(onRemove).toHaveBeenCalledWith("1");
	});

	it("shows what went wrong", () => {
		renderList({ error: "Não foi possível anexar o ficheiro." });

		expect(screen.getByText("Não foi possível anexar o ficheiro.")).toBeInTheDocument();
	});
});
