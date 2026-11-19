import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FileDrop } from "./FileDrop";

afterEach(cleanup);

const pdf = new File(["x"], "cc.pdf", { type: "application/pdf" });
const png = new File(["x"], "foto.png", { type: "image/png" });

function paste(files: File[]) {
	const event = new Event("paste", { bubbles: true, cancelable: true });
	Object.defineProperty(event, "clipboardData", { value: { files } });
	document.dispatchEvent(event);
	return event;
}

describe("FileDrop", () => {
	it("hands over a chosen file", async () => {
		const onFile = vi.fn();
		render(<FileDrop label="CC" kind="document" onFile={onFile} />);

		await userEvent.upload(screen.getByLabelText("CC"), pdf);

		expect(onFile).toHaveBeenCalledWith(pdf);
	});

	it("takes a chosen or dropped file in its compact row too", async () => {
		const onFile = vi.fn();
		render(<FileDrop label="CC" kind="document" onFile={onFile} compact />);

		await userEvent.upload(screen.getByLabelText("CC"), pdf);

		expect(onFile).toHaveBeenCalledWith(pdf);
		expect(screen.getByRole("button", { name: /Escolher ficheiro/ })).toBeInTheDocument();
		expect(screen.getByText(/JPG, PNG ou PDF/)).toBeInTheDocument();
	});

	it("opens the picker from its button and offers only the kind's files", async () => {
		render(<FileDrop label="CC" kind="photo" onFile={vi.fn()} />);
		const input = screen.getByLabelText("CC") as HTMLInputElement;
		const click = vi.spyOn(input, "click");

		await userEvent.click(screen.getByRole("button", { name: "Escolher ficheiro" }));

		expect(click).toHaveBeenCalled();
		expect(input).toHaveAttribute("accept", "image/jpeg,image/png");
	});

	it("says what it takes", () => {
		render(<FileDrop label="CC" kind="document" onFile={vi.fn()} />);

		expect(screen.getByText("JPG, PNG ou PDF, até 10 MB.")).toBeInTheDocument();
	});

	it("takes a dropped file", () => {
		const onFile = vi.fn();
		render(<FileDrop label="CC" kind="document" onFile={onFile} />);
		const area = screen.getByRole("button", { name: "Escolher ficheiro" }).parentElement as Element;

		fireEvent.dragOver(area, { dataTransfer: { files: [pdf] } });
		expect(screen.getByText("Largue o ficheiro aqui")).toBeInTheDocument();
		fireEvent.drop(area, { dataTransfer: { files: [pdf] } });

		expect(onFile).toHaveBeenCalledWith(pdf);
	});

	it("refuses a file of the wrong kind and says why", () => {
		const onFile = vi.fn();
		render(<FileDrop label="Manual" kind="pdf" onFile={onFile} />);

		fireEvent.change(screen.getByLabelText("Manual"), { target: { files: [png] } });

		expect(onFile).not.toHaveBeenCalled();
		expect(screen.getByRole("alert")).toHaveTextContent("Tipo de ficheiro não suportado. Use PDF.");
	});

	it("takes a pasted image when it is the only picker on screen", () => {
		const onFile = vi.fn();
		render(<FileDrop label="Esquema" kind="image" onFile={onFile} />);

		expect(paste([png]).defaultPrevented).toBe(true);
		expect(onFile).toHaveBeenCalledWith(png);
	});

	it("leaves pasted text alone", () => {
		const onFile = vi.fn();
		render(<FileDrop label="Esquema" kind="image" onFile={onFile} />);

		expect(paste([]).defaultPrevented).toBe(false);
		expect(onFile).not.toHaveBeenCalled();
	});

	it("gives a paste to the focused picker when there are several", () => {
		const first = vi.fn();
		const second = vi.fn();
		render(
			<>
				<FileDrop label="A" kind="image" onFile={first} />
				<FileDrop label="B" kind="image" onFile={second} buttonLabel="Escolher B" />
			</>,
		);

		paste([png]);
		expect(first).not.toHaveBeenCalled();
		expect(second).not.toHaveBeenCalled();

		screen.getByRole("button", { name: "Escolher B" }).focus();
		paste([png]);
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledWith(png);
	});

	it("takes no paste for PDFs", () => {
		const onFile = vi.fn();
		render(<FileDrop label="Manual" kind="pdf" onFile={onFile} />);

		paste([png]);

		expect(onFile).not.toHaveBeenCalled();
		expect(screen.queryByText(/Ctrl\/Cmd\+V/)).not.toBeInTheDocument();
	});

	it("waits while busy and shows an outside error", () => {
		render(<FileDrop label="CC" kind="document" onFile={vi.fn()} busy error="Sem ligação" />);

		expect(screen.getByRole("button", { name: "A enviar…" })).toBeDisabled();
		expect(screen.getByRole("alert")).toHaveTextContent("Sem ligação");
	});

	it("takes several files at once and says how many were left out", () => {
		const onFiles = vi.fn();
		render(<FileDrop label="Galeria" kind="media" multiple onFiles={onFiles} />);
		const video = new File(["x"], "jogo.mp4", { type: "video/mp4" });
		fireEvent.drop(screen.getByLabelText("Galeria").parentElement as HTMLElement, {
			dataTransfer: { files: [png, video, pdf] },
		});

		expect(onFiles).toHaveBeenCalledWith([png, video]);
		expect(screen.getByRole("alert")).toHaveTextContent("1 ficheiro(s) ficaram de fora.");
		expect(screen.getByRole("button", { name: "Escolher ficheiros" })).toBeInTheDocument();
	});
});
