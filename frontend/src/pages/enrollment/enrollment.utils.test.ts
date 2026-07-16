import { describe, expect, it } from "vitest";
import { validateCc, validateNif } from "./enrollment.utils";

describe("validateCc", () => {
	it("accepts 8 digits + 4 alphanumeric without space", () => {
		expect(validateCc("12345678ZZ90")).toBe(true);
	});

	it("accepts 8 digits + space + 4 alphanumeric", () => {
		expect(validateCc("12345678 ZZ90")).toBe(true);
	});

	it("accepts all-digit suffix", () => {
		expect(validateCc("123456781234")).toBe(true);
	});

	it("rejects only 3 chars after digits", () => {
		expect(validateCc("12345678ZZ9")).toBe(false);
	});

	it("rejects 5 chars after digits", () => {
		expect(validateCc("12345678ZZ901")).toBe(false);
	});

	it("rejects lowercase letters", () => {
		expect(validateCc("12345678zz90")).toBe(false);
	});

	it("rejects fewer than 8 digits", () => {
		expect(validateCc("1234567ZZ90")).toBe(false);
	});

	it("rejects empty string", () => {
		expect(validateCc("")).toBe(false);
	});
});

describe("validateNif", () => {
	it("accepts a valid NIF", () => {
		expect(validateNif("123456789")).toBe(true);
	});

	it("rejects NIF starting with 0", () => {
		expect(validateNif("023456789")).toBe(false);
	});

	it("rejects NIF with wrong checksum", () => {
		expect(validateNif("123456780")).toBe(false);
	});

	it("rejects empty string", () => {
		expect(validateNif("")).toBe(false);
	});
});
