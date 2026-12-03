// @vitest-environment jsdom
import { fireEvent, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useEscapeKey } from "./useEscapeKey";

describe("useEscapeKey", () => {
	it("closes on Escape only while open", () => {
		const onEscape = vi.fn();
		const { rerender } = renderHook(({ active }) => useEscapeKey(active, onEscape), {
			initialProps: { active: false },
		});
		fireEvent.keyDown(document, { key: "Escape" });
		expect(onEscape).not.toHaveBeenCalled();

		rerender({ active: true });
		fireEvent.keyDown(document, { key: "Enter" });
		fireEvent.keyDown(document, { key: "Escape" });
		expect(onEscape).toHaveBeenCalledOnce();
	});
});
