// @vitest-environment jsdom
import { renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useSchedulesContent } from "./useSchedulesContent";

const fetchSchedulesContent = vi.hoisted(() => vi.fn());
vi.mock("@/api/client", () => ({ fetchSchedulesContent }));

it("shows the usual discounts until the club's own arrive, and when they can't be read", async () => {
	fetchSchedulesContent.mockRejectedValueOnce(new Error("offline"));
	const { result, unmount } = renderHook(() => useSchedulesContent());
	expect(result.current).toMatchObject({ content: { siblingDiscount: 20 }, loading: true });
	await waitFor(() => expect(result.current.loading).toBe(false));
	expect(result.current.content.siblingDiscount).toBe(20);
	unmount();

	const own = { siblingDiscount: 15, multiActivityDiscount: 25, infoItems: ["Nota"] };
	fetchSchedulesContent.mockResolvedValue(own);
	const again = renderHook(() => useSchedulesContent());
	await waitFor(() => expect(again.result.current.content).toEqual(own));
});
