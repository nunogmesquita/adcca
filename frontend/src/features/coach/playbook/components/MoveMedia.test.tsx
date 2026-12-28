import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DiagramFrame } from "@/api/coachMoves";
import { MoveMedia } from "./MoveMedia";

const picture = vi.hoisted(() => ({ pictureOf: vi.fn() }));
vi.mock("../movePicture", () => picture);
const video = vi.hoisted(() => ({ videoOf: vi.fn() }));
vi.mock("../moveVideo", () => video);
const files = vi.hoisted(() => ({ downloadBlob: vi.fn() }));
vi.mock("@/utils/pdfUtils", async (actual) => ({ ...(await actual<object>()), ...files }));

const frame: DiagramFrame = { view: "FULL", note: null, items: [] };
const second: DiagramFrame = { ...frame, note: "Remate" };

function show(frames: DiagramFrame[]) {
	const onPlay = vi.fn();
	const onError = vi.fn();
	const onSpeed = vi.fn();
	render(
		<MoveMedia
			title="Saída de pressão 1"
			frames={frames}
			frame={frames.at(-1) ?? frame}
			playing={false}
			onPlay={onPlay}
			onError={onError}
			speed={1.5}
			onSpeed={onSpeed}
		/>,
	);
	return { onPlay, onError, onSpeed };
}
const button = (name: string) => screen.queryByRole("button", { name });

beforeEach(() => {
	picture.pictureOf.mockReset();
	video.videoOf.mockReset();
	files.downloadBlob.mockReset();
});
afterEach(cleanup);

describe("MoveMedia", () => {
	it("only takes a picture of a move with one step", () => {
		show([frame]);
		expect(button("Descarregar imagem do campo")).toBeInTheDocument();
		expect(button("Ver animação")).toBeNull();
		expect(button("Descarregar vídeo")).toBeNull();
	});

	it("plays, and downloads the step in sight and the whole move under its name", async () => {
		picture.pictureOf.mockResolvedValue("png");
		video.videoOf.mockResolvedValue({ blob: "mp4", extension: "mp4" });
		const { onPlay } = show([frame, second]);
		await userEvent.click(button("Ver animação") as HTMLElement);
		expect(onPlay).toHaveBeenCalledWith(true);

		await userEvent.click(button("Descarregar imagem do campo") as HTMLElement);
		expect(picture.pictureOf).toHaveBeenCalledWith(second);
		expect(files.downloadBlob).toHaveBeenCalledWith("png", "Saida_de_pressao_1.png");
		await userEvent.click(button("Descarregar vídeo") as HTMLElement);
		expect(video.videoOf).toHaveBeenCalledWith([frame, second], 1.5);
		expect(files.downloadBlob).toHaveBeenCalledWith("mp4", "Saida_de_pressao_1.mp4");
	});

	it("sets the speed of a move with several steps", async () => {
		const { onSpeed } = show([frame, second]);
		const speed = screen.getByLabelText("Velocidade");
		expect(speed).toHaveDisplayValue("1,5x");
		await userEvent.selectOptions(speed, "0,5x");
		expect(onSpeed).toHaveBeenCalledWith(0.5);
		cleanup();
		show([frame]);
		expect(screen.queryByLabelText("Velocidade")).toBeNull();
	});

	it("says when a file could not be made", async () => {
		picture.pictureOf.mockRejectedValue(new Error("no canvas"));
		const { onError } = show([frame]);
		await userEvent.click(button("Descarregar imagem do campo") as HTMLElement);
		await waitFor(() => expect(onError).toHaveBeenCalledWith("Não foi possível criar o ficheiro."));
	});
});
