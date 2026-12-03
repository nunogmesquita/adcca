// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { submitEnrollment } from "@/api/client";
import { ApiError } from "@/api/http";
import { type SubmitFields, useEnrollmentSubmit } from "./useEnrollmentSubmit";

// Mock the API module
vi.mock("@/api/client", () => ({
	submitEnrollment: vi.fn(),
}));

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

/** Sets up the default mock response and renders the hook. */
function setup(
	mockResponse = {
		submissionId: "1",
		athleteId: "a1",
		parentId: "p1",
		enrollmentCount: 1,
		athleteName: "João",
	},
) {
	mockedSubmit.mockResolvedValue(mockResponse);
	const onSuccess = vi.fn();
	const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));
	return { result, onSuccess };
}

describe("useEnrollmentSubmit", () => {
	it("should trim athlete and parent names", async () => {
		const { result } = setup({
			submissionId: "1",
			athleteId: "a1",
			parentId: "p1",
			enrollmentCount: 1,
			athleteName: "João Silva",
		});

		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		const request = mockedSubmit.mock.calls[0][0];
		expect(request.athlete.name).toBe("João Silva");
		expect(request.parent.name).toBe("Ana Silva");
	});

	it("hands the per-activity outcome to the success callback", async () => {
		const outcome = {
			sport: "Futsal",
			level: "PETIZES",
			status: "WAITLISTED",
			waitlistPosition: 2,
		};
		mockedSubmit.mockResolvedValueOnce({
			athleteId: "a",
			parentId: "p",
			whatsappLinks: [],
			calendarLinks: [{ sport: "Futsal", level: "PETIZES", link: "https://calendar.google.com/x" }],
			uploadToken: null,
			enrollments: [outcome],
		} as never);
		const { result, onSuccess } = setup();

		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		expect(onSuccess).toHaveBeenCalledWith(
			"a",
			"p",
			[],
			null,
			[outcome],
			[{ sport: "Futsal", level: "PETIZES", link: "https://calendar.google.com/x" }],
		);
	});

	it("resends a failed sign-up with the same idempotency key", async () => {
		mockedSubmit.mockRejectedValueOnce(new TypeError("Failed to fetch"));
		mockedSubmit.mockResolvedValueOnce({ athleteId: "a", parentId: "p" } as never);
		const { result } = setup();

		await act(async () => {
			await result.current.handleSubmit(createFields());
		});
		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		const keys = mockedSubmit.mock.calls.map((call) => call[2]);
		expect(keys[0]).toBeTruthy();
		expect(keys[1]).toBe(keys[0]);
	});

	it("sends the stored email verification with a new sign-up", async () => {
		sessionStorage.setItem(
			"adcca.parentVerificationToken",
			JSON.stringify({ token: "tok", expiresAt: Date.now() + 60_000 }),
		);
		const { result } = setup();

		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		expect(mockedSubmit.mock.calls[0][1]).toBe("tok");
		sessionStorage.clear();
	});

	it("should lowercase parent email", async () => {
		const { result } = setup();

		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		expect(mockedSubmit.mock.calls[0][0].parent.email).toBe("ana.silva@email.com");
	});

	it("should map relation 'mae' to 'MAE'", async () => {
		const { result } = setup();

		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		expect(mockedSubmit.mock.calls[0][0].parent.relation).toBe("MAE");
	});

	it("should default unknown relation to 'OUTRO'", async () => {
		const { result } = setup();
		const fields = createFields({ parent: { ...createFields().parent, relation: "unknown" } });

		await act(async () => {
			await result.current.handleSubmit(fields);
		});

		expect(mockedSubmit.mock.calls[0][0].parent.relation).toBe("OUTRO");
	});

	it("should convert height and weight strings to numbers", async () => {
		const { result } = setup();

		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		const athlete = mockedSubmit.mock.calls[0][0].athlete;
		expect(athlete.height).toBe(140);
		expect(athlete.weight).toBe(35);
	});

	it("should set height/weight to undefined when empty string", async () => {
		const { result } = setup();
		const fields = createFields({
			athlete: { ...createFields().athlete, height: "", weight: "" },
		});

		await act(async () => {
			await result.current.handleSubmit(fields);
		});

		const athlete = mockedSubmit.mock.calls[0][0].athlete;
		expect(athlete.height).toBeUndefined();
		expect(athlete.weight).toBeUndefined();
	});

	it("should convert empty optional strings to undefined", async () => {
		const { result } = setup();

		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		const athlete = mockedSubmit.mock.calls[0][0].athlete;
		expect(athlete.cc).toBeUndefined();
		expect(athlete.ccValidity).toBeUndefined();
	});

	it("should call onSuccess with athleteId, parentId and the upload grant on success", async () => {
		const { result, onSuccess } = setup({
			submissionId: "1",
			athleteId: "a-123",
			parentId: "p-456",
			enrollmentCount: 1,
			athleteName: "João",
			uploadToken: "grant",
		});

		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		expect(onSuccess).toHaveBeenCalledWith("a-123", "p-456", [], "grant", [], []);
	});

	it("should set submitError on failure", async () => {
		mockedSubmit.mockRejectedValue(new Error("NIF inválido"));
		const onSuccess = vi.fn();
		const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));

		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		expect(result.current.submitError).toBe("NIF inválido");
		expect(onSuccess).not.toHaveBeenCalled();
	});

	it("keeps the banner to the summary when the fields are listed apart", async () => {
		const fieldErrors = { "athlete.nif": "NIF inválido" };
		mockedSubmit.mockRejectedValue(
			new ApiError("NIF inválido", 400, undefined, fieldErrors, "Dados de entrada inválidos"),
		);
		const { result } = renderHook(() => useEnrollmentSubmit(vi.fn()));

		await act(async () => {
			await result.current.handleSubmit(createFields());
		});

		expect(result.current.submitError).toBe("Dados de entrada inválidos");
		expect(result.current.submitFieldErrors).toEqual(fieldErrors);
	});

	it("should set submitting to true during submission", async () => {
		let resolvePromise: (v: unknown) => void;
		mockedSubmit.mockReturnValue(
			new Promise((r) => {
				resolvePromise = r;
			}),
		);
		const onSuccess = vi.fn();
		const { result } = renderHook(() => useEnrollmentSubmit(onSuccess));

		act(() => {
			result.current.handleSubmit(createFields());
		});

		await waitFor(() => {
			expect(result.current.submitting).toBe(true);
		});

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
		const { result } = setup();
		const fields = createFields({ hasSibling: null, isCoachChild: null });

		await act(async () => {
			await result.current.handleSubmit(fields);
		});

		expect(mockedSubmit.mock.calls[0][0].hasSibling).toBe(false);
		expect(mockedSubmit.mock.calls[0][0].isCoachChild).toBe(false);
	});

	it("should map whatsApp null to false", async () => {
		const { result } = setup();
		const fields = createFields({ parent: { ...createFields().parent, whatsApp: null } });

		await act(async () => {
			await result.current.handleSubmit(fields);
		});

		expect(mockedSubmit.mock.calls[0][0].parent.whatsAppConsent).toBe(false);
	});
});
