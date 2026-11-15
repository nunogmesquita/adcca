import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MediaGrid } from "./MediaGrid";

describe("MediaGrid", () => {
	it("shows a video's length and the cover mark, and opens the clicked item", async () => {
		const onOpen = vi.fn();
		render(
			<MediaGrid
				items={[
					{ id: "a", kind: "PHOTO", thumbUrl: "https://cdn.test/a.jpg", cover: true },
					{ id: "b", kind: "VIDEO", thumbUrl: "https://cdn.test/b.jpg", durationSeconds: 298 },
				]}
				onOpen={onOpen}
			/>,
		);
		expect(screen.getByText("Capa")).toBeInTheDocument();
		expect(screen.getByText("4:58")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Abrir vídeo 2" }));
		expect(onOpen).toHaveBeenCalledWith(1);
	});
});
