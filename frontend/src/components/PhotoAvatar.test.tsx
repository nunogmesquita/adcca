import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmUpload, requestUploadUrl, uploadFileToS3 } from "@/api/documents";
import { PhotoAvatar } from "./PhotoAvatar";

vi.mock("@/api/documents", () => ({
	requestUploadUrl: vi.fn(),
	uploadFileToS3: vi.fn(),
	confirmUpload: vi.fn(),
	deleteDocument: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("PhotoAvatar", () => {
	it("sends a first photo through the shared upload dialog", async () => {
		vi.mocked(requestUploadUrl).mockResolvedValue({
			documentId: "p1",
			uploadUrl: "https://s3/put",
			expiresInSeconds: 900,
		});
		vi.mocked(uploadFileToS3).mockResolvedValue(undefined);
		vi.mocked(confirmUpload).mockResolvedValue({ id: "p1" } as never);
		const onPhotoChange = vi.fn();
		render(
			<PhotoAvatar initial="T" entityType="ATHLETE" entityId="a1" onPhotoChange={onPhotoChange} />,
		);

		await userEvent.click(screen.getByRole("button", { name: "Adicionar fotografia" }));
		const dialog = screen.getByRole("dialog");
		const input = within(dialog).getByLabelText("Ficheiro");
		expect(input).toHaveAttribute("accept", "image/jpeg,image/png");
		await userEvent.upload(input, new File(["x"], "t.png", { type: "image/png" }));
		await userEvent.click(within(dialog).getByRole("button", { name: "Enviar" }));

		await waitFor(() => expect(onPhotoChange).toHaveBeenCalledWith({ id: "p1" }));
		expect(requestUploadUrl).toHaveBeenCalledWith(
			expect.objectContaining({ entityType: "ATHLETE", entityId: "a1", docType: "PHOTO" }),
		);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("shows a saved photo larger before offering to replace it", async () => {
		render(
			<PhotoAvatar initial="T" photoUrl="https://s3/t.jpg" entityType="ATHLETE" entityId="a1" />,
		);

		await userEvent.click(screen.getByRole("button", { name: "Ver fotografia" }));
		await userEvent.click(screen.getByRole("button", { name: "Substituir" }));

		expect(within(screen.getByRole("dialog")).getByLabelText("Ficheiro")).toBeInTheDocument();
	});

	it("draws the same sizes as Avatar, so it shrinks on phones too", () => {
		render(<PhotoAvatar initial="T" entityType="ATHLETE" entityId="a1" />);
		expect(screen.getByText("T")).toHaveClass("h-16", "sm:h-24");
	});

	it("shows no camera on a photo that can't be changed", () => {
		const { container } = render(
			<PhotoAvatar initial="T" entityType="ATHLETE" entityId="a1" disabled />,
		);
		expect(container.querySelector(".material-symbols-outlined")).toBeNull();
	});

	it("sends through another source and offers no delete when it can't", async () => {
		const source = {
			requestUploadUrl: vi.fn().mockResolvedValue({ documentId: "d1", uploadUrl: "https://s3/u" }),
			confirmUpload: vi.fn().mockResolvedValue({ id: "d1" }),
		};
		render(
			<PhotoAvatar
				initial="T"
				photoUrl="https://s3/t.jpg"
				photoDocumentId="p1"
				entityType="COACH"
				entityId="c1"
				source={source}
			/>,
		);

		await userEvent.click(screen.getByRole("button", { name: "Ver fotografia" }));

		expect(screen.getByRole("button", { name: "Substituir" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Eliminar" })).not.toBeInTheDocument();
	});
});
