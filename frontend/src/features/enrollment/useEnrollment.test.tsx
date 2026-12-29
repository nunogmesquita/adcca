import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type AthleteRenewalData, submitEnrollment, submitRenewal } from "@/api/client";
import { ApiError } from "@/api/http";
import { useEnrollment } from "./useEnrollment";

vi.mock("@/api/client", () => ({ submitEnrollment: vi.fn(), submitRenewal: vi.fn() }));
vi.mock("@/api/parentVerification", () => ({ getParentVerificationToken: () => "token" }));

const answer = { athleteId: "a1", parentId: "p1", enrollments: [], whatsappLinks: [] } as never;

beforeEach(() => {
	vi.mocked(submitEnrollment).mockResolvedValue(answer);
	vi.mocked(submitRenewal).mockResolvedValue(answer);
});
afterEach(() => vi.clearAllMocks());

describe("useEnrollment answers", () => {
	it("keeps two changes made in the same moment", () => {
		const { result } = renderHook(() => useEnrollment());

		act(() => {
			result.current.changeAthlete({ name: "João" });
			result.current.changeAthlete({ gender: "M" });
			result.current.changeParent({ email: "ana@email.com" });
			result.current.change({ hasSibling: true });
		});

		expect(result.current.answers).toMatchObject({
			athlete: { name: "João", gender: "M" },
			parent: { email: "ana@email.com" },
			hasSibling: true,
		});
	});
});

describe("useEnrollment steps", () => {
	it("goes through the steps in order and remembers the furthest one", () => {
		const { result } = renderHook(() => useEnrollment());

		act(() => result.current.next());
		act(() => result.current.next());
		act(() => result.current.goTo("activities"));

		expect(result.current.step).toBe("activities");
		expect(result.current.furthestStep).toBe(2);
	});
});

describe("useEnrollment submit", () => {
	it("sends the sign-up with the parent's verification and shows what came of it", async () => {
		const { result } = renderHook(() => useEnrollment());
		act(() => result.current.changeAthlete({ name: "João" }));

		await act(() => result.current.submit());

		expect(submitEnrollment).toHaveBeenCalledWith(
			expect.objectContaining({ athlete: expect.objectContaining({ name: "João" }) }),
			"token",
			expect.any(String),
		);
		expect(result.current.result).toBe(answer);
		expect(result.current.step).toBe("uploads");
	});

	it("resends a failed sign-up with the same key", async () => {
		vi.mocked(submitEnrollment).mockRejectedValueOnce(new TypeError("Failed to fetch"));
		const { result } = renderHook(() => useEnrollment());

		await act(() => result.current.submit());
		expect(result.current.step).not.toBe("uploads");
		await act(() => result.current.submit());

		const [first, second] = vi.mocked(submitEnrollment).mock.calls.map((call) => call[2]);
		expect(first).toBeTruthy();
		expect(second).toBe(first);
		expect(result.current.failure).toBeNull();
	});

	it("renews an athlete on file, starting from their record", async () => {
		const record = { id: "a1", name: "João", parent: { name: "Ana", email: "ana@email.com" } };
		const { result } = renderHook(() => useEnrollment(record as AthleteRenewalData));

		await act(() => result.current.submit());

		expect(submitRenewal).toHaveBeenCalledWith(
			expect.objectContaining({
				athleteId: "a1",
				athlete: expect.objectContaining({ name: "João" }),
			}),
			"token",
		);
		expect(submitEnrollment).not.toHaveBeenCalled();
	});

	it("keeps the message to the summary when the fields are listed apart", async () => {
		const fieldErrors = { "athlete.nif": "NIF inválido" };
		vi.mocked(submitEnrollment).mockRejectedValue(
			new ApiError("NIF inválido", 400, undefined, fieldErrors, "Dados de entrada inválidos"),
		);
		const { result } = renderHook(() => useEnrollment());

		await act(() => result.current.submit());

		expect(result.current.failure).toEqual({ message: "Dados de entrada inválidos", fieldErrors });
	});

	it("says it is sending until the server answers", async () => {
		let respond = (_: never) => {};
		vi.mocked(submitEnrollment).mockReturnValue(
			new Promise((resolve) => {
				respond = resolve;
			}),
		);
		const { result } = renderHook(() => useEnrollment());

		act(() => void result.current.submit());
		expect(result.current.submitting).toBe(true);

		await act(async () => respond(answer));
		expect(result.current.submitting).toBe(false);
	});
});
