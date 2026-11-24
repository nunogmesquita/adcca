import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type LightboxItem, MediaLightbox } from "./MediaLightbox";

const items: LightboxItem[] = [
	{ kind: "PHOTO", src: "https://cdn.test/1.jpg", alt: "Torneio, foto 1", downloadName: "1.jpg" },
	{
		kind: "VIDEO",
		src: "https://cdn.test/2.mp4",
		alt: "Torneio, vídeo 2",
		poster: "https://cdn.test/2.jpg",
	},
	{ kind: "PHOTO", src: "https://cdn.test/3.jpg", alt: "Torneio, foto 3" },
];

function Harness({ onClose = () => {} }: { onClose?: () => void }) {
	const [index, setIndex] = useState<number | null>(0);
	return (
		<MediaLightbox
			items={items}
			index={index}
			onIndexChange={setIndex}
			onClose={() => {
				setIndex(null);
				onClose();
			}}
			actions={() => [{ key: "cover", label: "Definir como capa", onSelect: () => {} }]}
		/>
	);
}

describe("MediaLightbox", () => {
	afterEach(cleanup);

	it("steps through photos and plays a video in place", async () => {
		render(<Harness />);
		expect(screen.getByRole("img", { name: "Torneio, foto 1" })).toBeInTheDocument();
		expect(screen.getByText("1 / 3")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Anterior" })).not.toBeInTheDocument();

		await userEvent.click(screen.getByRole("button", { name: "Seguinte" }));
		const video = document.querySelector("video");
		expect(video).toHaveAttribute("src", "https://cdn.test/2.mp4");
		expect(video).toHaveAttribute("poster", "https://cdn.test/2.jpg");

		fireEvent.keyDown(screen.getByRole("dialog"), { key: "ArrowRight" });
		expect(screen.getByText("3 / 3")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Seguinte" })).not.toBeInTheDocument();
	});

	it("follows a swipe", () => {
		render(<Harness />);
		const dialog = screen.getByRole("dialog");
		// Both lists on each event, as a browser sends them: the scroll lock reads changedTouches too.
		const start = [{ clientX: 300, clientY: 200 }];
		const end = [{ clientX: 100, clientY: 200 }];
		fireEvent.touchStart(dialog, { touches: start, changedTouches: start });
		fireEvent.touchEnd(dialog, { touches: [], changedTouches: end });
		expect(screen.getByText("2 / 3")).toBeInTheDocument();
	});

	it("offers a download where a name is given, the extra actions and closing", async () => {
		const onClose = vi.fn();
		render(<Harness onClose={onClose} />);
		expect(screen.getByRole("link", { name: "Descarregar" })).toHaveAttribute("download", "1.jpg");
		expect(screen.getByRole("button", { name: "Mais ações" })).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
		expect(onClose).toHaveBeenCalled();
	});
});
