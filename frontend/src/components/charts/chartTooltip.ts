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
