import type { A4Assets } from "./a4Assets";
import { type A4Sheet, RED, type SheetFont, SOFT, type TextStyle, WHITE } from "./a4Sheet";

const MARGIN = 8.5;
const BAND_HEIGHT = 15;
const BAND_GAP = 3;
const BAND_SIZE = 17;
/** Where text of a size starts so it sits in the middle of the band. */
const middle = (top: number, size: number) => top + (BAND_HEIGHT - size * 0.35) / 2;

type Point = readonly [number, number];

/** jsPDF draws a line as the steps from each point to the next. */
const steps = (points: readonly Point[]): [number, number][] =>
	points.slice(1).map(([x, y], i) => {
		const [fromX, fromY] = points[i] as Point;
		return [x - fromX, y - fromY];
	});

const FAMILY: Record<SheetFont, [string, string]> = {
	body: ["Hanken", "normal"],
	bold: ["Hanken", "bold"],
	display: ["BigShoulders", "normal"],
};

/** A jsPDF document as an A4Sheet. jsPDF only loads when a sheet is asked for. */
export async function pdfSheet(landscape: boolean, assets: A4Assets): Promise<A4Sheet> {
	const { jsPDF } = await import("jspdf");
	const pdf = new jsPDF({
		orientation: landscape ? "landscape" : "portrait",
		unit: "mm",
		format: "a4",
		compress: true,
	});
	pdf.addFileToVFS("hanken-400.ttf", assets.fonts.body);
	pdf.addFont("hanken-400.ttf", "Hanken", "normal");
	pdf.addFileToVFS("hanken-700.ttf", assets.fonts.bold);
	pdf.addFont("hanken-700.ttf", "Hanken", "bold");
	pdf.addFileToVFS("shoulders-800.ttf", assets.fonts.display);
	pdf.addFont("shoulders-800.ttf", "BigShoulders", "normal");

	const apply = ({ font = "body", size = 10, color = "#1a1a1a" }: TextStyle) => {
		const [family, style] = FAMILY[font];
		pdf.setFont(family, style);
		pdf.setFontSize(size);
		pdf.setTextColor(color);
	};

	const width = pdf.internal.pageSize.getWidth();
	const height = pdf.internal.pageSize.getHeight();

	const sheet: A4Sheet = {
		width,
		height,
		margin: MARGIN,
		text(value, x, y, style = {}) {
			apply(style);
			if (style.angle) {
				// jsPDF aligns turned text across the page, not along it: x is the middle of the line.
				const half = pdf.getTextWidth(value) / 2;
				pdf.text(value, x, y + half, { angle: style.angle, baseline: "middle" });
				return;
			}
			pdf.text(value, x, y, { align: style.align ?? "left", baseline: "top" });
		},
		lines(value, maxWidth, style = {}, maxLines) {
			apply(style);
			const all: string[] = pdf.splitTextToSize(value, maxWidth);
			if (maxLines === undefined || all.length <= maxLines) return all;
			const kept = all.slice(0, maxLines);
			kept[maxLines - 1] = `${kept[maxLines - 1]?.replace(/[\s,.;:]+$/, "")}…`;
			return kept;
		},
		textWidth(value, style = {}) {
			apply(style);
			return pdf.getTextWidth(value);
		},
		box(x, y, boxWidth, boxHeight, fill, stroke) {
			if (fill) pdf.setFillColor(fill);
			if (stroke) {
				pdf.setDrawColor(stroke);
				pdf.setLineWidth(0.26);
			}
			const mode = fill && stroke ? "FD" : fill ? "F" : "S";
			pdf.rect(x, y, boxWidth, boxHeight, mode);
		},
		line(x1, y1, x2, y2, color = "#71717a") {
			pdf.setDrawColor(color);
			pdf.setLineWidth(0.26);
			pdf.line(x1, y1, x2, y2);
		},
		circle(cx, cy, r, fill, stroke, strokeWidth = 0.26) {
			if (fill) pdf.setFillColor(fill);
			if (stroke) {
				pdf.setDrawColor(stroke);
				pdf.setLineWidth(strokeWidth);
			}
			pdf.circle(cx, cy, r, fill && stroke ? "FD" : fill ? "F" : "S");
		},
		polygon(points, fill) {
			const [first] = points;
			if (!first || points.length < 3) return;
			pdf.setFillColor(fill);
			pdf.lines(steps(points), first[0], first[1], [1, 1], "F", true);
		},
		polyline(points, color, lineWidth, dash, closed) {
			const [first] = points;
			if (!first || points.length < 2) return;
			pdf.setDrawColor(color);
			pdf.setLineWidth(lineWidth);
			pdf.setLineCap(dash ? "butt" : "round");
			pdf.setLineJoin("round");
			if (dash) pdf.setLineDashPattern([...dash], 0);
			pdf.lines(steps(points), first[0], first[1], [1, 1], "S", Boolean(closed));
			if (dash) pdf.setLineDashPattern([], 0);
			pdf.setLineCap("butt");
		},
		clip(x, y, clipWidth, clipHeight, draw) {
			pdf.saveGraphicsState();
			pdf.rect(x, y, clipWidth, clipHeight, null);
			pdf.clip();
			pdf.discardPath();
			draw();
			pdf.restoreGraphicsState();
		},
		image(data, x, y, imageWidth, imageHeight) {
			pdf.addImage(data, "PNG", x, y, imageWidth, imageHeight);
		},
		crest(x, y, crestHeight) {
			if (!assets.crest) return 0;
			const crestWidth = crestHeight * assets.crest.ratio;
			sheet.image(assets.crest.data, x, y, crestWidth, crestHeight);
			return crestWidth;
		},
		band(team, title, detail) {
			const inner = width - 2 * MARGIN;
			const y = 6;
			sheet.box(MARGIN, y, inner, BAND_HEIGHT, RED);
			let crestWidth = 0;
			if (assets.crest) {
				const crestHeight = BAND_HEIGHT - 2;
				crestWidth = crestHeight * assets.crest.ratio;
				sheet.image(assets.crest.data, (width - crestWidth) / 2, y + 1, crestWidth, crestHeight);
			}
			// Each side keeps to its half, shrinking a long name rather than running over the crest.
			const half = (inner - crestWidth) / 2 - 5 - BAND_GAP;
			const fitted = (value: string) => {
				const full = sheet.textWidth(value, { font: "display", size: BAND_SIZE });
				return full > half ? (BAND_SIZE * half) / full : BAND_SIZE;
			};
			const upperTeam = team.toUpperCase();
			const teamStyle = { font: "display", size: fitted(upperTeam), color: WHITE } as const;
			sheet.text(upperTeam, MARGIN + 5, middle(y, teamStyle.size), teamStyle);
			const right = width - MARGIN - 5;
			const upperDetail = detail.toUpperCase();
			const upperTitle = title.toUpperCase();
			const size = fitted(`${upperTitle} ${upperDetail}`);
			const style = { font: "display", size, color: WHITE } as const;
			sheet.text(upperDetail, right, middle(y, size), {
				...style,
				color: "#ffc299",
				align: "right",
			});
			const used = sheet.textWidth(`${upperDetail} `, style);
			sheet.text(upperTitle, right - used, middle(y, size), { ...style, align: "right" });
			return y + BAND_HEIGHT + BAND_GAP;
		},
		addPage() {
			pdf.addPage("a4", landscape ? "landscape" : "portrait");
		},
		finish(footer) {
			const pages = pdf.getNumberOfPages();
			for (let page = 1; page <= pages; page += 1) {
				pdf.setPage(page);
				const style = { size: 8.5, color: SOFT };
				sheet.text(footer, MARGIN, height - 6.5, style);
				sheet.text(`Página ${page} de ${pages}`, width - MARGIN, height - 6.5, {
					...style,
					align: "right",
				});
			}
		},
		blob() {
			return pdf.output("blob");
		},
	};
	return sheet;
}
