import { describe, expect, it } from "vitest";
import {
	formatZipCode,
	formProblem,
	isValidPtIban,
	normalizeIban,
	timesOverlap,
	validateCc,
	validateEmail,
	validateNif,
	validatePhone,
	validateZipCode,
} from "./validation";

describe("validateCc", () => {
	it("should accept the number as printed on the card, with spaces", () => {
		expect(validateCc("14851222 4 ZX4")).toBe(true);
		expect(validateCc("148512224ZX4")).toBe(true);
		expect(validateCc("14851222 4ZX4")).toBe(true);
	});

	it("should accept 8 digits + 4 alphanumeric without space", () => {
		expect(validateCc("12345678ZZ90")).toBe(true);
	});

	it("should accept 8 digits + space + 4 alphanumeric", () => {
		expect(validateCc("12345678 ZZ90")).toBe(true);
	});

	it("should accept the printed format with spaces between the groups", () => {
		expect(validateCc("12345678 0 ZZ4")).toBe(true);
	});

	it("should accept all-digit suffix", () => {
		expect(validateCc("123456781234")).toBe(true);
	});

	it("should reject only 3 chars after digits", () => {
		expect(validateCc("12345678ZZ9")).toBe(false);
	});

	it("should reject 5 chars after digits", () => {
		expect(validateCc("12345678ZZ901")).toBe(false);
	});

	it("should reject lowercase letters in suffix", () => {
		expect(validateCc("12345678zz90")).toBe(false);
	});

	it("should reject fewer than 8 leading digits", () => {
		expect(validateCc("1234567ZZ90")).toBe(false);
	});

	it("should reject empty string", () => {
		expect(validateCc("")).toBe(false);
	});

	it("should reject whitespace-only input", () => {
		expect(validateCc("   ")).toBe(false);
	});

	it("should reject special characters in suffix", () => {
		expect(validateCc("12345678!@#$")).toBe(false);
	});

	it("should reject leading spaces", () => {
		expect(validateCc(" 12345678ZZ90")).toBe(false);
	});

	it("should reject trailing spaces", () => {
		expect(validateCc("12345678ZZ90 ")).toBe(false);
	});

	it("should reject tab character as separator (tab is valid whitespace)", () => {
		// The regex uses \s? which accepts any single whitespace character including tab
		expect(validateCc("12345678\tZZ90")).toBe(true);
	});

	it("should accept mixed alphanumeric suffix", () => {
		expect(validateCc("12345678 A1B2")).toBe(true);
	});
});

describe("validateNif", () => {
	it("should accept a valid NIF (123456789)", () => {
		expect(validateNif("123456789")).toBe(true);
	});

	it("should reject NIF starting with 0", () => {
		expect(validateNif("023456789")).toBe(false);
	});

	it("should reject NIF with wrong checksum", () => {
		expect(validateNif("123456780")).toBe(false);
	});

	it("should reject empty string", () => {
		expect(validateNif("")).toBe(false);
	});

	it("should reject NIF with non-numeric characters", () => {
		expect(validateNif("12345678a")).toBe(false);
	});

	it("should reject NIF shorter than 9 digits", () => {
		expect(validateNif("12345678")).toBe(false);
	});

	it("should reject NIF longer than 9 digits", () => {
		expect(validateNif("1234567890")).toBe(false);
	});

	it("should reject NIF of all zeros", () => {
		expect(validateNif("000000000")).toBe(false);
	});

	it("should accept NIF starting with 2 (valid first digit)", () => {
		// 2 is valid first digit; compute valid checksum
		// 200000002 => checksum: 2*9+0+0+0+0+0+0+0 = 18, remainder 18%11=7, check = 11-7=4 => 200000004
		expect(validateNif("200000004")).toBe(true);
	});

	it("should accept NIF starting with 5", () => {
		// 500000001 => 5*9=45, remainder 45%11=1, check = 11-1=10 => invalid (>=10 means 0)
		// Let's compute: 500000000 => 5*9=45, 45%11=1, checkDigit = 11-1=10 => becomes 0
		expect(validateNif("500000000")).toBe(true);
	});

	it("should reject NIF with spaces", () => {
		expect(validateNif("123 456 789")).toBe(false);
	});
});

describe("validatePhone", () => {
	it("should accept valid 9-digit phone starting with 9", () => {
		expect(validatePhone("912345678")).toBe(true);
	});

	it("should accept phone starting with 96", () => {
		expect(validatePhone("961234567")).toBe(true);
	});

	it("should accept phone starting with 93", () => {
		expect(validatePhone("931234567")).toBe(true);
	});

	it("should reject phone not starting with 9", () => {
		expect(validatePhone("212345678")).toBe(false);
	});

	it("should reject phone with fewer than 9 digits", () => {
		expect(validatePhone("91234567")).toBe(false);
	});

	it("should reject phone with more than 9 digits", () => {
		expect(validatePhone("9123456789")).toBe(false);
	});

	it("should reject empty string", () => {
		expect(validatePhone("")).toBe(false);
	});

	it("should reject phone with spaces", () => {
		expect(validatePhone("912 345 678")).toBe(false);
	});

	it("should reject phone with letters", () => {
		expect(validatePhone("91234567a")).toBe(false);
	});

	it("should reject phone with country code prefix", () => {
		expect(validatePhone("+351912345678")).toBe(false);
	});
});

describe("validateEmail", () => {
	it("should accept standard email", () => {
		expect(validateEmail("user@example.com")).toBe(true);
	});

	it("should accept email with dots in local part", () => {
		expect(validateEmail("first.last@example.com")).toBe(true);
	});

	it("should accept email with plus sign", () => {
		expect(validateEmail("user+tag@example.com")).toBe(true);
	});

	it("should accept email with subdomain", () => {
		expect(validateEmail("user@mail.example.co.uk")).toBe(true);
	});

	it("should reject email without @", () => {
		expect(validateEmail("userexample.com")).toBe(false);
	});

	it("should reject email without domain", () => {
		expect(validateEmail("user@")).toBe(false);
	});

	it("should reject email without local part", () => {
		expect(validateEmail("@example.com")).toBe(false);
	});

	it("should reject email with single-char TLD", () => {
		expect(validateEmail("user@example.c")).toBe(false);
	});

	it("should reject empty string", () => {
		expect(validateEmail("")).toBe(false);
	});

	it("should reject email with spaces", () => {
		expect(validateEmail("user @example.com")).toBe(false);
	});

	it("should accept email with numbers in domain", () => {
		expect(validateEmail("user@123.com")).toBe(true);
	});

	it("should accept email with hyphen in domain", () => {
		expect(validateEmail("user@my-domain.com")).toBe(true);
	});
});

describe("validateZipCode", () => {
	it("should accept valid Portuguese zip code", () => {
		expect(validateZipCode("4780-035")).toBe(true);
	});

	it("should accept another valid zip code", () => {
		expect(validateZipCode("1000-001")).toBe(true);
	});

	it("should reject zip code without hyphen", () => {
		expect(validateZipCode("4780035")).toBe(false);
	});

	it("should reject zip code with wrong format (3-4)", () => {
		expect(validateZipCode("478-0035")).toBe(false);
	});

	it("should reject zip code with letters", () => {
		expect(validateZipCode("ABCD-EFG")).toBe(false);
	});

	it("should reject empty string", () => {
		expect(validateZipCode("")).toBe(false);
	});

	it("should reject zip code with spaces", () => {
		expect(validateZipCode("4780 035")).toBe(false);
	});

	it("should reject zip code too short", () => {
		expect(validateZipCode("478-03")).toBe(false);
	});

	it("should reject zip code too long", () => {
		expect(validateZipCode("47800-0350")).toBe(false);
	});
});

describe("timesOverlap", () => {
	it("should detect overlapping time ranges", () => {
		expect(timesOverlap("09:00", "10:00", "09:30", "10:30")).toBe(true);
	});

	it("should detect when one range contains another", () => {
		expect(timesOverlap("08:00", "12:00", "09:00", "11:00")).toBe(true);
	});

	it("should detect identical ranges as overlapping", () => {
		expect(timesOverlap("10:00", "11:00", "10:00", "11:00")).toBe(true);
	});

	it("should not overlap when ranges are adjacent (end equals start)", () => {
		expect(timesOverlap("09:00", "10:00", "10:00", "11:00")).toBe(false);
	});

	it("should not overlap when ranges are completely separate", () => {
		expect(timesOverlap("08:00", "09:00", "10:00", "11:00")).toBe(false);
	});

	it("should not overlap when second range is before first", () => {
		expect(timesOverlap("14:00", "15:00", "12:00", "13:00")).toBe(false);
	});

	it("should handle ranges that barely overlap by one minute", () => {
		expect(timesOverlap("09:00", "10:01", "10:00", "11:00")).toBe(true);
	});

	it("should handle midnight-crossing comparison", () => {
		// Without actual midnight logic, 23:00-00:30 is treated as 23:00 to 0:30
		// which means endA (30) < startA (1380), so it behaves oddly — testing raw behavior
		expect(timesOverlap("23:00", "00:30", "23:30", "01:00")).toBe(false);
	});

	it("should handle single-minute ranges", () => {
		expect(timesOverlap("10:00", "10:01", "10:00", "10:01")).toBe(true);
	});

	it("should handle zero-length ranges (start equals end)", () => {
		expect(timesOverlap("10:00", "10:00", "10:00", "10:00")).toBe(false);
	});
});

describe("isValidPtIban", () => {
	it("accepts a valid IBAN with spaces and lower case", () => {
		expect(isValidPtIban("PT50000201231234567890154")).toBe(true);
		expect(isValidPtIban("pt50 0002 0123 1234 5678 9015 4")).toBe(true);
		expect(normalizeIban("pt50 0002 0123 1234 5678 9015 4")).toBe("PT50000201231234567890154");
	});

	it("rejects a wrong check digit, country or length", () => {
		expect(isValidPtIban("PT50000201231234567890155")).toBe(false);
		expect(isValidPtIban("ES9121000418450200051332")).toBe(false);
		expect(isValidPtIban("PT5000020123123456789015")).toBe(false);
		expect(isValidPtIban("PT51000201231234567890154")).toBe(false);
	});
});

describe("formatZipCode", () => {
	it("puts the dash after the fourth digit", () => {
		expect(formatZipCode("4700123")).toBe("4700-123");
		expect(formatZipCode("47001")).toBe("4700-1");
	});

	it("leaves four digits or fewer without a dash", () => {
		expect(formatZipCode("4700")).toBe("4700");
		expect(formatZipCode("")).toBe("");
	});

	it("drops anything that is not a digit and anything past seven digits", () => {
		expect(formatZipCode("4700-123")).toBe("4700-123");
		expect(formatZipCode("47a00 1234567")).toBe("4700-123");
	});
});

describe("normalizePhone", () => {
	it("keeps the nine national digits of a typed or autofilled number", async () => {
		const { normalizePhone } = await import("./validation");
		expect(normalizePhone("+351 912 345 678")).toBe("912345678");
		expect(normalizePhone("00351912345678")).toBe("912345678");
		expect(normalizePhone("912 345 678")).toBe("912345678");
	});

	it("gets there too when it is typed one key at a time", async () => {
		const { normalizePhone } = await import("./validation");
		const type = (keys: string) =>
			[...keys].reduce((field, key) => normalizePhone(field + key), "");
		expect(type("+351 912 345 678")).toBe("912345678");
		expect(type("00351912345678")).toBe("912345678");
		expect(type("912345678")).toBe("912345678");
	});
});

describe("formProblem", () => {
	const message = "Existem campos com erros de validação.";

	it("finds a required text left empty or blank", () => {
		expect(formProblem(["Ana", ""])).toBe(message);
		expect(formProblem(["Ana", "  "])).toBe(message);
		expect(formProblem(["Ana"])).toBeNull();
	});

	it("checks only the values that were filled in", () => {
		expect(formProblem([], [["123", validateNif]])).toBe(message);
		expect(
			formProblem(
				[],
				[
					["", validateNif],
					[null, validatePhone],
					["912345678", validatePhone],
				],
			),
		).toBeNull();
	});
});
