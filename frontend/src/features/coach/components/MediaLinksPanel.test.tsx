import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MediaLink } from "@/api/coachGameExtras";
import { MediaLinksPanel } from "./MediaLinksPanel";

afterEach(cleanup);

const link: MediaLink = {
	id: "m1",
	url: "https://drive.google.com/file/d/abc/view",
	label: "Jogo completo",
	kickoffOffsetSeconds: 95,
};

function show(isGame = true, links: MediaLink[] = [link]) {
	const onAdd = vi.fn().mockResolvedValue(undefined);
	const onRemove = vi.fn().mockResolvedValue(undefined);
	render(<MediaLinksPanel links={links} isGame={isGame} onAdd={onAdd} onRemove={onRemove} />);
	return { onAdd, onRemove };
}

describe("MediaLinksPanel", () => {
	it("lists the links, opening in a new tab, with where a game starts in the video", () => {
		show();
		const anchor = screen.getByRole("link", { name: "Jogo completo" });
		expect(anchor).toHaveAttribute("href", link.url);
		expect(anchor).toHaveAttribute("target", "_blank");
		expect(anchor).toHaveAttribute("rel", expect.stringContaining("noopener"));
		expect(screen.getByText("O jogo começa aos 1:35")).toBeInTheDocument();
	});

	it("says what to do when there are none", () => {
		show(true, []);
		expect(
			screen.getByText("Ainda não há ligações. Cole o link do YouTube ou do Google Drive."),
		).toBeInTheDocument();
	});

	it("adds a link with a name and the second the game kicks off", async () => {
		const { onAdd } = show();
		const add = screen.getByRole("button", { name: "Adicionar ligação" });
		expect(add).toBeDisabled();
		await userEvent.type(screen.getByLabelText(/Link/), "https://drive.google.com/file/d/xyz/view");
		await userEvent.type(screen.getByLabelText("Nome"), "Parte 2");
		await userEvent.type(screen.getByLabelText(/Início do jogo no vídeo/), "2:10");
		await userEvent.click(add);
		expect(onAdd).toHaveBeenCalledWith({
			url: "https://drive.google.com/file/d/xyz/view",
			label: "Parte 2",
			kickoffOffsetSeconds: 130,
		});
	});

	it("only takes https links, and a time that can be read", async () => {
		show();
		const add = screen.getByRole("button", { name: "Adicionar ligação" });
		await userEvent.type(screen.getByLabelText(/Link/), "http://example.com/v");
		expect(add).toBeDisabled();
		await userEvent.clear(screen.getByLabelText(/Link/));
		await userEvent.type(screen.getByLabelText(/Link/), "https://example.com/v");
		expect(add).toBeEnabled();
		await userEvent.type(screen.getByLabelText(/Início do jogo no vídeo/), "abc");
		expect(add).toBeDisabled();
	});

	it("has no kickoff field for a training", async () => {
		const { onAdd } = show(false, []);
		expect(screen.queryByLabelText(/Início do jogo no vídeo/)).not.toBeInTheDocument();
		await userEvent.type(screen.getByLabelText(/Link/), "https://drive.google.com/x");
		await userEvent.click(screen.getByRole("button", { name: "Adicionar ligação" }));
		expect(onAdd).toHaveBeenCalledWith({
			url: "https://drive.google.com/x",
			label: null,
			kickoffOffsetSeconds: null,
		});
	});

	it("removes a link, and shows why something failed", async () => {
		const { onRemove } = show();
		await userEvent.click(screen.getByRole("button", { name: "Remover Jogo completo" }));
		expect(onRemove).toHaveBeenCalledWith("m1");
		cleanup();
		const onAdd = vi.fn().mockRejectedValue(new Error("Indique um link https válido."));
		render(<MediaLinksPanel links={[]} isGame={false} onAdd={onAdd} onRemove={vi.fn()} />);
		await userEvent.type(screen.getByLabelText(/Link/), "https://x.pt");
		await userEvent.click(screen.getByRole("button", { name: "Adicionar ligação" }));
		await waitFor(() =>
			expect(screen.getByText("Indique um link https válido.")).toBeInTheDocument(),
		);
	});
});
