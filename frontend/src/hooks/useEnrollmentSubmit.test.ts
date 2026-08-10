import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Mock the API module
vi.mock("@/api/client", () => ({
	submitEnrollment: vi.fn(),
}));

import { submitEnrollment } from "@/api/client";
import { type SubmitFields, useEnrollmentSubmit } from "./useEnrollmentSubmit";

const mockedSubmit = vi.mocked(submitEnrollment);

afterEach(() => {
	vi.clearAllMocks();
});

function createFields(overrides: Partial<SubmitFields> = {}): SubmitFields {
	return {
		athlete: {
			name: " João Silva ",
			birthDate: "2015-05-10",
			gender: "M",
			schoolYear: "ANO_4",
			nif: "123456789",
			cc: "",
			ccValidity: "",
			niss: "",
			healthNumber: "",
			address: " Rua Principal 5 ",
			zipCode: "4000-100",
			city: "Porto",
			phone: "912345678",
			height: "140",
			weight: "35",
			isCaldinhasStudent: true,
		},
		parent: {
			name: " Ana Silva ",
			email: " Ana.SILVA@email.com ",
			phone: "961234567",
			nif: "",
			cc: "",
			ccValidity: "",
			relation: "mae",
			whatsApp: true,
		},
		selections: [{ sport: "Futsal", level: "PETIZES" }],
		hasSibling: true,
		isCoachChild: null,
		consentCancel: true,
		consentData: true,
		consentImage: false,
		observations: " Sem observações ",
		...overrides,
	};
}

describe("useEnrollmentSubmit", () => {
	it("should trim athlete and parent names", async () => {
		// Given
		mockedSubmit.mockResolvedValue({
			submissionId: "1",
			athleteId: "a1",
			parentId: "p1",
			enrollmentCount: 1,
			athleteName: "João Silva",
		});
		const onSuccess = vi.fn();
		const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));

		// When
		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		// Then
		const request = mockedSubmit.mock.calls[0][0];
		expect(request.athlete.name).toBe("João Silva");
		expect(request.parent.name).toBe("Ana Silva");
	});

	it("should lowercase parent email", async () => {
		// Given
		mockedSubmit.mockResolvedValue({
			submissionId: "1",
			athleteId: "a1",
			parentId: "p1",
			enrollmentCount: 1,
			athleteName: "João",
		});
		const onSuccess = vi.fn();
		const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));

		// When
		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		// Then
		expect(mockedSubmit.mock.calls[0][0].parent.email).toBe("ana.silva@email.com");
	});

	it("should map relation 'mae' to 'MAE'", async () => {
		// Given
		mockedSubmit.mockResolvedValue({
			submissionId: "1",
			athleteId: "a1",
			parentId: "p1",
			enrollmentCount: 1,
			athleteName: "João",
		});
		const onSuccess = vi.fn();
		const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));

		// When
		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		// Then
		expect(mockedSubmit.mock.calls[0][0].parent.relation).toBe("MAE");
	});

	it("should default unknown relation to 'OUTRO'", async () => {
		// Given
		mockedSubmit.mockResolvedValue({
			submissionId: "1",
			athleteId: "a1",
			parentId: "p1",
			enrollmentCount: 1,
			athleteName: "João",
		});
		const onSuccess = vi.fn();
		const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));
		const fields = createFields({ parent: { ...createFields().parent, relation: "unknown" } });

		// When
		await act(async () => {
			await result.current.handleSubmit(fields);
		});

		// Then
		expect(mockedSubmit.mock.calls[0][0].parent.relation).toBe("OUTRO");
	});

	it("should convert height and weight strings to numbers", async () => {
		// Given
		mockedSubmit.mockResolvedValue({
			submissionId: "1",
			athleteId: "a1",
			parentId: "p1",
			enrollmentCount: 1,
			athleteName: "João",
		});
		const onSuccess = vi.fn();
		const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));

		// When
		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		// Then
		const athlete = mockedSubmit.mock.calls[0][0].athlete;
		expect(athlete.height).toBe(140);
		expect(athlete.weight).toBe(35);
	});

	it("should set height/weight to undefined when empty string", async () => {
		// Given
		mockedSubmit.mockResolvedValue({
			submissionId: "1",
			athleteId: "a1",
			parentId: "p1",
			enrollmentCount: 1,
			athleteName: "João",
		});
		const onSuccess = vi.fn();
		const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));
		const fields = createFields({
			athlete: { ...createFields().athlete, height: "", weight: "" },
		});

		// When
		await act(async () => {
			await result.current.handleSubmit(fields);
		});

		// Then
		const athlete = mockedSubmit.mock.calls[0][0].athlete;
		expect(athlete.height).toBeUndefined();
		expect(athlete.weight).toBeUndefined();
	});

	it("should convert empty optional strings to undefined", async () => {
		// Given
		mockedSubmit.mockResolvedValue({
			submissionId: "1",
			athleteId: "a1",
			parentId: "p1",
			enrollmentCount: 1,
			athleteName: "João",
		});
		const onSuccess = vi.fn();
		const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));

		// When
		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		// Then
		const athlete = mockedSubmit.mock.calls[0][0].athlete;
		expect(athlete.cc).toBeUndefined();
		expect(athlete.niss).toBeUndefined();
		expect(athlete.ccValidity).toBeUndefined();
	});

	it("should call onSuccess with athleteId and parentId on success", async () => {
		// Given
		mockedSubmit.mockResolvedValue({
			submissionId: "1",
			athleteId: "a-123",
			parentId: "p-456",
			enrollmentCount: 1,
			athleteName: "João",
		});
		const onSuccess = vi.fn();
		const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));

		// When
		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		// Then
		expect(onSuccess).toHaveBeenCalledWith("a-123", "p-456", []);
	});

	it("should set submitError on failure", async () => {
		// Given
		mockedSubmit.mockRejectedValue(new Error("NIF inválido"));
		const onSuccess = vi.fn();
		const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));

		// When
		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		// Then
		expect(result.current.submitError).toBe("NIF inválido");
		expect(onSuccess).not.toHaveBeenCalled();
	});

	it("should set submitting to true during submission", async () => {
		// Given
		let resolvePromise: (v: unknown) => void;
		mockedSubmit.mockReturnValue(
			new Promise((r) => {
				resolvePromise = r;
			}),
		);
		const onSuccess = vi.fn();
		const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));

		// When
		act(() => {
			result.current.handleSubmit(createFields());
		});

		// Then
		await waitFor(() => {
			expect(result.current.submitting).toBe(true);
		});

		// Cleanup
		await act(async () => {
			resolvePromise!({
				submissionId: "1",
				athleteId: "a1",
				parentId: "p1",
				enrollmentCount: 1,
				athleteName: "João",
			});
		});
		expect(result.current.submitting).toBe(false);
	});

	it("should map hasSibling null to false", async () => {
		// Given
		mockedSubmit.mockResolvedValue({
			submissionId: "1",
			athleteId: "a1",
			parentId: "p1",
			enrollmentCount: 1,
			athleteName: "João",
		});
		const onSuccess = vi.fn();
		const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));
		const fields = createFields({ hasSibling: null, isCoachChild: null });

		// When
		await act(async () => {
			await result.current.handleSubmit(fields);
		});

		// Then
		expect(mockedSubmit.mock.calls[0][0].hasSibling).toBe(false);
		expect(mockedSubmit.mock.calls[0][0].isCoachChild).toBe(false);
	});

	it("should map whatsApp null to false", async () => {
		// Given
		mockedSubmit.mockResolvedValue({
			submissionId: "1",
			athleteId: "a1",
			parentId: "p1",
			enrollmentCount: 1,
			athleteName: "João",
		});
		const onSuccess = vi.fn();
		const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));
		const fields = createFields({ parent: { ...createFields().parent, whatsApp: null } });

		// When
		await act(async () => {
			await result.current.handleSubmit(fields);
		});

		// Then
		expect(mockedSubmit.mock.calls[0][0].parent.whatsAppConsent).toBe(false);
	});
});
