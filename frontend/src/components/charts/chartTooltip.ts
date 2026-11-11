import type { CSSProperties } from "react";
import type { ChartTheme } from "@/hooks/useChartTheme";

/** How every chart's tooltip box looks, in the current theme. */
export function tooltipStyle(ct: ChartTheme): CSSProperties {
	return {
		fontSize: 12,
		borderRadius: 8,
		background: ct.tooltipBg,
		borderColor: ct.tooltipBorder,
		color: ct.tooltipText,
	};
}

/**
 * Recharts prints a separator even for a series with no name, so an unnamed value would read
 * ": 20 €". With [named], the row shows the series or slice it belongs to.
 */
export function tooltipRow(format: (value: number) => string, named: boolean) {
	return {
		separator: named ? ": " : "",
		formatter: (value: unknown, name: unknown): [string, string] => [
			format(Number(value)),
			named ? String(name) : "",
		],
	};
}
