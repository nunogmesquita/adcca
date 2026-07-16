const PT_NIF_REGEX = /^[1-9]\d{8}$/;
const PT_CC_REGEX = /^\d{8}\s?[A-Z0-9]{4}$/;

export function validateCc(cc: string): boolean {
	return PT_CC_REGEX.test(cc);
}

export function validateNif(nif: string): boolean {
	if (!PT_NIF_REGEX.test(nif)) return false;
	const digits = nif.split("").map(Number);
	const checksum = digits.slice(0, 8).reduce((sum, d, i) => sum + d * (9 - i), 0);
	const remainder = checksum % 11;
	const checkDigit = remainder < 2 ? 0 : 11 - remainder;
	return digits[8] === checkDigit;
}

export function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
	const toMin = (t: string) => {
		const parts = t.split(":").map(Number);
		return (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
	};
	return toMin(startA) < toMin(endB) && toMin(startB) < toMin(endA);
}
