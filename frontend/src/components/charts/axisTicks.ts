const COUNT = 5;

/** Drops the noise floating point leaves: 0.30000000000000004 is 0.3. */
const clean = (value: number) => Number(value.toPrecision(12));

const upFrom = (first: number, step: number) =>
	Array.from({ length: COUNT }, (_, i) => clean(first + i * step));

/** [rough] rounded up to an easy step: a twentieth of the next power of ten, or a whole number under ten. */
function easyStep(rough: number, stepsUp: number, whole: boolean): number {
	const digits = Math.floor(Math.log10(rough)) + 1;
	const unit = digits === 1 ? 1 : 10 ** digits / 20;
	const step = clean((Math.ceil(clean(rough / unit)) + stepsUp) * unit);
	return whole ? Math.ceil(step) : step;
}

/** All the values are the same, so they go in the middle; zero goes at the bottom. */
function ticksAround(value: number): number[] {
	const size = Math.abs(value);
	const step = size === 0 || size >= 1 ? 1 : 10 ** Math.floor(Math.log10(size));
	const middle = value === 0 ? 2 : Math.floor(clean(value / step)) * step;
	return upFrom(middle - 2 * step, step);
}

/**
 * The five numbers beside a chart's vertical axis: evenly spaced, easy to read and reaching from
 * [min] to [max] with little to spare. Zero is one of them whenever it is in between. [whole]
 * keeps them whole, for things that are counted.
 */
export function axisTicks(min: number, max: number, whole = false): number[] {
	if (min === max) return ticksAround(min);
	const rough = clean((max - min) / (COUNT - 1));
	for (let stepsUp = 0; ; stepsUp++) {
		const step = easyStep(rough, stepsUp, whole);
		const middle = min <= 0 && max >= 0 ? 0 : Math.trunc(clean((min + max) / 2 / step)) * step;
		const below = Math.ceil(clean((middle - min) / step));
		const above = Math.ceil(clean((max - middle) / step));
		const spare = COUNT - (below + above + 1);
		// The spare ones go above, unless every value is below zero.
		if (spare >= 0) return upFrom(middle - (max > 0 ? below : below + spare) * step, step);
	}
}
