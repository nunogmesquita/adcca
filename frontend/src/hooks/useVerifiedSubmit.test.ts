// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hasParentVerificationFor } from "@/api/parentVerification";
import { useVerifiedSubmit } from "./useVerifiedSubmit";

vi.mock("@/api/parentVerification", () => ({
	hasParentVerificationFor: vi.fn(),
}));

afterEach(() => vi.clearAllMocks());

describe("useVerifiedSubmit", () => {
	it("submits at once when the email is already verified", () => {
		vi.mocked(hasParentVerificationFor).mockReturnValue(true);
		const submit = vi.fn();
		const { result } = renderHook(() => useVerifiedSubmit("maria@test.com", submit));

		act(() => result.current.requestSubmit());

		expect(submit).toHaveBeenCalledOnce();
		expect(result.current.dialog.open).toBe(false);
		expect(hasParentVerificationFor).toHaveBeenCalledWith("maria@test.com");
	});

	it("asks for verification first, then submits once verified", () => {
		vi.mocked(hasParentVerificationFor).mockReturnValue(false);
		const submit = vi.fn();
		const { result } = renderHook(() => useVerifiedSubmit(" Maria@Test.com ", submit));

		act(() => result.current.requestSubmit());

		expect(submit).not.toHaveBeenCalled();
		expect(result.current.dialog.open).toBe(true);
		expect(result.current.dialog.email).toBe("maria@test.com");

		act(() => result.current.dialog.onVerified());

		expect(submit).toHaveBeenCalledOnce();
		expect(result.current.dialog.open).toBe(false);
	});

	it("closing the verification submits nothing", () => {
		vi.mocked(hasParentVerificationFor).mockReturnValue(false);
		const submit = vi.fn();
		const { result } = renderHook(() => useVerifiedSubmit("maria@test.com", submit));

		act(() => result.current.requestSubmit());
		act(() => result.current.dialog.onClose());

		expect(submit).not.toHaveBeenCalled();
		expect(result.current.dialog.open).toBe(false);
	});

	it("submits directly when the flow was verified earlier (no form email)", () => {
		const submit = vi.fn();
		const { result } = renderHook(() => useVerifiedSubmit(null, submit));

		act(() => result.current.requestSubmit());

		expect(submit).toHaveBeenCalledOnce();
		expect(hasParentVerificationFor).not.toHaveBeenCalled();
	});
});
