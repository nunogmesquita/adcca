import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicEditionEnrollmentResponse } from "@/api/colonias";
import { ApiError } from "@/api/http";
import { EMPTY_CAMP_ANSWERS } from "./campAnswers";
import { useCampSignUp } from "./useCampSignUp";

const verified = vi.hoisted(() => ({ email: "" }));
vi.mock("@/api/parentVerification", () => ({
	getParentVerificationToken: () => "tok",
	hasParentVerificationFor: (email: string) => email === verified.email,
}));

const send = vi.fn();
const start = (withEditionCards = false) =>
	renderHook(() =>
		useCampSignUp({ initial: EMPTY_CAMP_ANSWERS, editionLabel: "Dias", withEditionCards, send }),
	).result;

const ana = { id: "a1", name: "Ana", birthDate: "2017-01-01", gender: "F" };

beforeEach(() => {
	verified.email = "";
	send.mockReset().mockResolvedValue({ waitlisted: false } as PublicEditionEnrollmentResponse);
});

describe("useCampSignUp", () => {
	it("takes a new child through their details and their guardian's", () => {
		const form = start();
		expect(form.current.step).toBe("childType");

		act(() => form.current.chooseChildType(false));
		expect(form.current.step).toBe("childInfo");
		act(() => form.current.next());
		expect(form.current.step).toBe("parent");
		act(() => form.current.next());
		expect(form.current.step).toBe("edition");
		act(() => form.current.next());
		expect(form.current.step).toBe("summary");
	});

	it("takes an athlete from being picked straight to the edition", () => {
		const form = start();

		act(() => form.current.chooseChildType(true));
		expect(form.current.step).toBe("athleteSearch");
		act(() => form.current.chooseAthlete(ana));

		expect(form.current.step).toBe("edition");
		expect(form.current.answers).toMatchObject({
			isAdccaAthlete: true,
			athleteId: "a1",
			childName: "Ana",
			childBirthDate: "2017-01-01",
		});
	});

	it("goes back one step, and lets go of the athlete when the child is someone new", async () => {
		const form = start();
		act(() => form.current.chooseChildType(true));
		act(() => form.current.chooseAthlete(ana));

		act(() => form.current.back());
		await waitFor(() => expect(form.current.step).toBe("athleteSearch"));
		act(() => form.current.back());
		await waitFor(() => expect(form.current.step).toBe("childType"));
		act(() => form.current.chooseChildType(false));

		expect(form.current.answers.athleteId).toBeNull();
	});

	it("starts at the edition cards when the camp has them", () => {
		const form = start(true);

		expect(form.current.step).toBe("editionCards");
		expect(form.current.steps[0]?.key).toBe("editionCards");
	});

	it("asks a new child's guardian to confirm their email before sending", async () => {
		const form = start();
		act(() => form.current.changeParent({ email: "Rui@example.com" }));

		act(() => form.current.submit());
		expect(send).not.toHaveBeenCalled();
		expect(form.current.emailCheck).toMatchObject({ open: true, email: "rui@example.com" });

		await act(async () => form.current.emailCheck.onVerified());
		expect(send).toHaveBeenCalledWith(form.current.answers, "tok");
		expect(form.current.step).toBe("success");
		expect(form.current.result).toEqual({ waitlisted: false });
	});

	it("keeps the parent on the form and says why when the sign-up is refused", async () => {
		send.mockRejectedValue(new ApiError("Esta edição já fechou.", 400));
		const form = start();
		act(() => form.current.chooseChildType(true));
		act(() => form.current.chooseAthlete(ana));

		await act(async () => form.current.submit());

		expect(form.current.error).toBe("Esta edição já fechou.");
		expect(form.current.submitting).toBe(false);
		expect(form.current.step).toBe("edition");
	});
});
