import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_FILES_PER_BATCH, useUploadQueue } from "./useUploadQueue";

const media = vi.hoisted(() => ({ prepareMedia: vi.fn() }));
vi.mock("@/utils/media/prepareMedia", async (original) => ({
	...(await original<typeof import("@/utils/media/prepareMedia")>()),
	prepareMedia: media.prepareMedia,
}));

const file = (name: string) => new File(["x"], name, { type: "image/jpeg" });

beforeEach(() => {
	media.prepareMedia.mockImplementation(async (f: File) => ({ kind: "PHOTO", fileName: f.name }));
});

describe("useUploadQueue", () => {
	it("sends every file, lets a failed one be tried again and keeps the finished ones", async () => {
		let attempts = 0;
		const send = vi.fn(async (prepared: { fileName: string }, onProgress: (f: number) => void) => {
			onProgress(0.5);
			if (prepared.fileName === "b.jpg" && attempts++ === 0) throw new Error("dropped");
		});
		const { result } = renderHook(() => useUploadQueue(send));

		act(() => {
			result.current.add([file("a.jpg"), file("b.jpg"), file("c.jpg")]);
		});
		expect(result.current.busy).toBe(false);
		act(() => result.current.start());

		await waitFor(() => expect(result.current.busy).toBe(false));
		expect(result.current.done).toBe(2);
		expect(result.current.failed).toBe(1);
		expect(result.current.entries.find((e) => e.file.name === "b.jpg")?.error).toBe(
			"O envio falhou.",
		);

		act(() => result.current.retry(result.current.entries[1]?.id ?? ""));
		await waitFor(() => expect(result.current.done).toBe(3));
	});

	it("explains a video that is too long", async () => {
		const { MediaProblem } = await import("@/utils/media/prepareMedia");
		media.prepareMedia.mockRejectedValue(new MediaProblem("tooLong"));
		const { result } = renderHook(() => useUploadQueue(vi.fn()));
		act(() => {
			result.current.add([file("jogo.mov")]);
			result.current.start();
		});
		await waitFor(() => expect(result.current.failed).toBe(1));
		expect(result.current.entries[0]?.error).toBe("O vídeo tem mais de 5 minutos.");
	});

	it("takes at most one batch of files and asks before leaving mid-upload", async () => {
		let release = () => {};
		const send = vi.fn(() => new Promise<void>((resolve) => (release = resolve)));
		const { result } = renderHook(() => useUploadQueue(send));
		let left = 0;
		act(() => {
			left = result.current.add(
				Array.from({ length: MAX_FILES_PER_BATCH + 2 }, (_, i) => file(`${i}.jpg`)),
			);
		});
		expect(left).toBe(2);
		expect(result.current.entries).toHaveLength(MAX_FILES_PER_BATCH);

		act(() => result.current.start());
		await waitFor(() => expect(send).toHaveBeenCalled());
		const event = new Event("beforeunload", { cancelable: true });
		window.dispatchEvent(event);
		expect(event.defaultPrevented).toBe(true);
		act(() => result.current.cancel());
		release();
	});
});
