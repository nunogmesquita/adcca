import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MediaUploadDialog } from "./MediaUploadDialog";

const media = vi.hoisted(() => ({ prepareMedia: vi.fn() }));
vi.mock("@/utils/media/prepareMedia", async (original) => ({
	...(await original<typeof import("@/utils/media/prepareMedia")>()),
	prepareMedia: media.prepareMedia,
}));

beforeEach(() => {
	media.prepareMedia.mockImplementation(async (f: File) => ({ kind: "PHOTO", fileName: f.name }));
});
afterEach(cleanup);

const teams = [
	{ id: "a", name: "Sub-11 A" },
	{ id: "b", name: "Sub-11 B" },
];

describe("MediaUploadDialog", () => {
	it("creates the album with its teams, then sends the photos to it", async () => {
		const create = vi.fn().mockResolvedValue("album-1");
		const send = vi.fn().mockResolvedValue(undefined);
		const onUploaded = vi.fn();
		render(
			<MediaUploadDialog
				open
				onClose={vi.fn()}
				newAlbum={{ initial: { title: "", takenOn: "2026-12-14", teamIds: ["a"] }, teams, create }}
				send={send}
				onUploaded={onUploaded}
			/>,
		);
		const sendButton = screen.getByRole("button", { name: "Enviar 0" });
		expect(sendButton).toBeDisabled();

		await userEvent.type(screen.getByLabelText(/Título/), "Torneio de Natal");
		await userEvent.click(screen.getByLabelText("Sub-11 B"));
		await userEvent.upload(screen.getByLabelText("Escolher fotos e vídeos"), [
			new File(["x"], "1.jpg", { type: "image/jpeg" }),
			new File(["x"], "2.jpg", { type: "image/jpeg" }),
		]);
		await userEvent.click(screen.getByRole("button", { name: "Enviar 2" }));

		await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
		expect(create).toHaveBeenCalledWith({
			title: "Torneio de Natal",
			takenOn: "2026-12-14",
			teamIds: ["a", "b"],
		});
		expect(send.mock.calls[0]?.[0]).toBe("album-1");
		await userEvent.click(await screen.findByRole("button", { name: "Ver álbum" }));
		expect(onUploaded).toHaveBeenCalledWith("album-1");
	});

	it("adds to an existing album without asking for its fields", async () => {
		const send = vi.fn().mockRejectedValue(new Error("network"));
		render(
			<MediaUploadDialog
				open
				albumId="album-9"
				onClose={vi.fn()}
				send={send}
				onUploaded={vi.fn()}
			/>,
		);
		expect(screen.queryByLabelText(/Título/)).not.toBeInTheDocument();

		await userEvent.upload(
			screen.getByLabelText("Escolher fotos e vídeos"),
			new File(["x"], "1.jpg", { type: "image/jpeg" }),
		);
		await userEvent.click(screen.getByRole("button", { name: "Enviar 1" }));

		expect(await screen.findByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
		expect(send.mock.calls[0]?.[0]).toBe("album-9");
	});
});
