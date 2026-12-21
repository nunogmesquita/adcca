// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const chooseResult = vi.fn();
vi.mock("@/api/coachLive", () => ({ chooseResult: (...args: unknown[]) => chooseResult(...args) }));
vi.mock("@/api/http", () => ({ isConnectionFailure: (err: unknown) => err instanceof TypeError }));

import { handResultToLive, sendWaitingResultChoices } from "./resultChoice";

beforeEach(() => localStorage.clear());
afterEach(() => chooseResult.mockReset());

describe("handing the result to the live record", () => {
	it("waits on the device with no connection and goes with the next send", async () => {
		chooseResult.mockRejectedValueOnce(new TypeError("offline"));
		expect(await handResultToLive("t1", "g1")).toBe(false);

		chooseResult.mockResolvedValueOnce(undefined);
		await sendWaitingResultChoices();
		expect(chooseResult).toHaveBeenLastCalledWith("t1", "g1", "LIVE");

		await sendWaitingResultChoices();
		expect(chooseResult).toHaveBeenCalledTimes(2);
	});

	it("passes on an error that is not a lost connection", async () => {
		chooseResult.mockRejectedValueOnce(new Error("Proibido"));
		await expect(handResultToLive("t1", "g1")).rejects.toThrow("Proibido");
	});
});
