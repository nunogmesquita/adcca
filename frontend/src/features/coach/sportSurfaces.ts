/** A stroke of a drawing: its path on a 400 x 200 surface and how thick it is. */
export interface SurfaceLine {
	readonly d: string;
	readonly width: number;
	/** Lane ropes: dashed, so they appear instead of being drawn. */
	readonly dashed?: boolean;
}

export interface SportSurface {
	readonly lines: readonly SurfaceLine[];
	/** Areas painted in, such as the dark squares of a chessboard. */
	readonly fill?: string;
}

const LINE = 2.7;
const line = (d: string, width = LINE): SurfaceLine => ({ d, width });
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** A rectangle of a square floor seen from its corner; the floor goes from 0 to 1 on each side. */
function tilted(x0: number, y0: number, x1: number, y1: number): string {
	const at = (x: number, y: number) => `${200 + (x - y) * 200} ${(x + y) * 100}`;
	return `M${at(x0, y0)}L${at(x1, y0)}L${at(x1, y1)}L${at(x0, y1)}Z`;
}

const darkSquares = range(64)
	.map((n) => [n % 8, Math.floor(n / 8)] as const)
	.filter(([x, y]) => (x + y) % 2 === 1)
	.map(([x, y]) => tilted(x / 8, y / 8, (x + 1) / 8, (y + 1) / 8))
	.join("");

/** The tatami's mats, each pair turned the other way from the one beside it. */
const mats = range(8).map((n) => {
	const x = (n % 4) * 100;
	const y = Math.floor(n / 4) * 100;
	const seam =
		(n + Math.floor(n / 4)) % 2 === 1 ? `M${x + 50} ${y}V${y + 100}` : `M${x} ${y + 50}H${x + 100}`;
	return line(`M${x} ${y}H${x + 100}V${y + 100}H${x}Z${seam}`, 2.4);
});

const wave = (y: number) => line(`M20 ${y}${"q10 -7 20 0t20 0".repeat(9)}`, 2.4);

/** What each sport is played on, whole, seen from above (the board and the floor from a corner). */
const SURFACES: Record<string, SportSurface> = {
	// The court of CourtLines: penalty areas at 6 m and the centre circle.
	Futsal: {
		lines: [
			line("M2 2H398V198H2Z"),
			line("M200 2V198"),
			line("M2 30A60 60 0 0 1 62 90V110A60 60 0 0 1 2 170"),
			line("M398 30A60 60 0 0 0 338 90V110A60 60 0 0 0 398 170"),
			line("M170 100A30 30 0 1 1 230 100A30 30 0 1 1 170 100"),
		],
	},
	// 18 x 9 m with the attack lines at 3 m, and the net across.
	Voleibol: {
		lines: [
			line("M2 2H398V198H2Z"),
			line("M133 2V198"),
			line("M267 2V198"),
			line("M195 -10V210M205 -10V210", 3.4),
			line(
				range(23)
					.map((n) => `M195 ${n * 10 - 10}H205`)
					.join(""),
				1.7,
			),
		],
	},
	Ténis: {
		lines: [
			line("M2 8H398V192H2Z"),
			line("M2 31H398M2 169H398"),
			line("M92 31V169M308 31V169"),
			line("M92 100H308"),
			line("M200 -4V204", 5),
		],
	},
	Xadrez: { lines: [line(tilted(0, 0, 1, 1), 3.4)], fill: darkSquares },
	// The rink, and the figure of eight skated on it.
	Patinagem: {
		lines: [
			line("M90 2H310A88 98 0 0 1 310 198H90A88 98 0 0 1 90 2Z"),
			line("M90 22H310A70 78 0 0 1 310 178H90A70 78 0 0 1 90 22Z"),
			line("M200 100C240 40 320 50 320 100S240 160 200 100S80 50 80 100S160 160 200 100", 4),
		],
	},
	// The sprung floor with its border, and a tumbling pass across the diagonal.
	Ginástica: {
		lines: [
			line("M200 0L400 100L200 200L0 100Z"),
			line("M200 16L368 100L200 184L32 100Z"),
			line("M60 100C75 55 115 55 130 100C145 40 190 40 205 100C222 20 275 20 292 100", 4),
			line("M32 100L368 100", 1.7),
		],
	},
	// A ribbon in the air.
	"Dança Criativa": {
		lines: [
			line("M-10 110C60 10 120 10 190 100S310 200 410 60", 3),
			line("M-10 119C60 24 120 24 190 105S310 188 410 72", 3),
			line("M-10 128C60 38 120 38 190 110S310 176 410 84", 3),
			line("M-10 137C60 52 120 52 190 115S310 164 410 96", 3),
			line("M-10 146C60 66 120 66 190 120S310 152 410 108", 3),
			line("M255 60C225 20 285 5 285 42S235 90 215 55", 4),
		],
	},
	// The mats, and the two marks the opponents start from.
	Karaté: { lines: [...mats, line("M160 85V115M240 85V115", 6.8)] },
	"Adaptação ao Meio Aquático": {
		lines: [
			line("M2 2H398V198H2Z", 3.4),
			...[51, 100, 149].map((y) => ({ ...line(`M2 ${y}H398`, 3.4), dashed: true })),
			...[28, 77, 126, 175].map(wave),
		],
	},
};

/** The drawing of a sport; none for one the club adds later. */
export const sportSurface = (sport: string): SportSurface | undefined => SURFACES[sport];
