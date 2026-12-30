import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useQuestion } from "./useQuestion";

describe("useQuestion", () => {
	it("shows what is asked until it is answered, and resolves with the answer", async () => {
		const { result } = renderHook(() => useQuestion<string>());
		expect(result.current.asked).toBeNull();

		let answered: Promise<boolean> | undefined;
		act(() => {
			answered = result.current.ask("Manter o horário?");
		});
		expect(result.current.asked).toBe("Manter o horário?");

		act(() => result.current.answer(false));
		await expect(answered).resolves.toBe(false);
		expect(result.current.asked).toBeNull();
	});
});
