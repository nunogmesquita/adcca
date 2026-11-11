import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CoachResource } from "@/api/coachResources";
import { ResourceRow } from "./ResourceRow";

afterEach(cleanup);

const video: CoachResource = {
	id: "r1",
	title: "Saídas de pressão em 4x3",
	category: "TRAINING",
	kind: "VIDEO",
	source: null,
	url: "https://youtu.be/abc",
	authorName: "Rui",
	canManage: true,
	createdAt: "2026-10-31T10:00:00Z",
};

describe("ResourceRow", () => {
	it("opens the entry in a new tab and says who added it", () => {
		render(<ResourceRow resource={video} onEdit={vi.fn()} onDelete={vi.fn()} />);
		const link = screen.getByRole("link", { name: video.title });
		expect(link).toHaveAttribute("href", "https://youtu.be/abc");
		expect(link).toHaveAttribute("target", "_blank");
		expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
		expect(screen.getByText("Vídeo, adicionado por Rui")).toBeInTheDocument();
	});

	it("shows only the source of a seeded entry, with nothing to remove", () => {
		render(
			<ResourceRow
				resource={{ ...video, source: "Gomes et al. 2024", authorName: null, canManage: false }}
				onEdit={vi.fn()}
				onDelete={vi.fn()}
			/>,
		);
		expect(screen.getByText("Gomes et al. 2024")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Mais opções" })).not.toBeInTheDocument();
	});

	it("keeps the title readable when a file has no link", () => {
		render(
			<ResourceRow
				resource={{ ...video, kind: "PDF", url: null }}
				onEdit={vi.fn()}
				onDelete={vi.fn()}
			/>,
		);
		expect(screen.queryByRole("link")).not.toBeInTheDocument();
		expect(screen.getByText(video.title)).toBeInTheDocument();
	});

	it("offers to remove it from the menu", async () => {
		const onDelete = vi.fn();
		render(<ResourceRow resource={video} onEdit={vi.fn()} onDelete={onDelete} />);
		await userEvent.click(screen.getByRole("button", { name: "Mais opções" }));
		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
		expect(onDelete).toHaveBeenCalledWith(video);
	});

	it("offers to edit it from the menu", async () => {
		const onEdit = vi.fn();
		render(<ResourceRow resource={video} onEdit={onEdit} onDelete={vi.fn()} />);
		await userEvent.click(screen.getByRole("button", { name: "Mais opções" }));
		await userEvent.click(screen.getByRole("button", { name: "Editar" }));
		expect(onEdit).toHaveBeenCalledWith(video);
	});
});
