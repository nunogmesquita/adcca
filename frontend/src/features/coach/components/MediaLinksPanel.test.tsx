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

function show(links: MediaLink[] = [link]) {
	const onAdd = vi.fn().mockResolvedValue(undefined);
	const onRemove = vi.fn().mockResolvedValue(undefined);
	render(<MediaLinksPanel links={links} onAdd={onAdd} onRemove={onRemove} />);
	return { onAdd, onRemove };
}

describe("MediaLinksPanel", () => {
	it("lists the links, opening in a new tab, still telling where an older link's game starts", () => {
		show();
		const anchor = screen.getByRole("link", { name: "Jogo completo" });
		expect(anchor).toHaveAttribute("href", link.url);
		expect(anchor).toHaveAttribute("target", "_blank");
		expect(anchor).toHaveAttribute("rel", expect.stringContaining("noopener"));
		expect(screen.getByText("O jogo começa aos 1:35")).toBeInTheDocument();
	});

	it("says what to do when there are none", () => {
		show([]);
		expect(
			screen.getByText("Ainda não há ligações. Cole o link do YouTube ou do Google Drive."),
		).toBeInTheDocument();
	});

	it("asks only for the link, with no name or kickoff time", async () => {
		const { onAdd } = show([]);
		expect(screen.queryByLabelText("Nome")).not.toBeInTheDocument();
		expect(screen.queryByLabelText(/Início do jogo no vídeo/)).not.toBeInTheDocument();
		const add = screen.getByRole("button", { name: "Adicionar ligação" });
		expect(add).toBeDisabled();
		await userEvent.type(screen.getByLabelText(/Link/), "https://drive.google.com/file/d/xyz/view");
		await userEvent.click(add);
		expect(onAdd).toHaveBeenCalledWith({
			url: "https://drive.google.com/file/d/xyz/view",
			label: null,
			kickoffOffsetSeconds: null,
		});
	});

	it("only takes https links", async () => {
		show();
		const add = screen.getByRole("button", { name: "Adicionar ligação" });
		await userEvent.type(screen.getByLabelText(/Link/), "http://example.com/v");
		expect(add).toBeDisabled();
		await userEvent.clear(screen.getByLabelText(/Link/));
		await userEvent.type(screen.getByLabelText(/Link/), "https://example.com/v");
		expect(add).toBeEnabled();
	});

	it("removes a link, and shows why something failed", async () => {
		const { onRemove } = show();
		await userEvent.click(screen.getByRole("button", { name: "Remover Jogo completo" }));
		expect(onRemove).toHaveBeenCalledWith("m1");
		cleanup();
		const onAdd = vi.fn().mockRejectedValue(new Error("Indique um link https válido."));
		render(<MediaLinksPanel links={[]} onAdd={onAdd} onRemove={vi.fn()} />);
		await userEvent.type(screen.getByLabelText(/Link/), "https://x.pt");
		await userEvent.click(screen.getByRole("button", { name: "Adicionar ligação" }));
		await waitFor(() =>
			expect(screen.getByText("Indique um link https válido.")).toBeInTheDocument(),
		);
	});
});
