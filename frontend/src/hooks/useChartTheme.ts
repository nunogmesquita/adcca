import { useTheme } from "@/contexts/ThemeContext";

export interface ChartTheme {
	gridStroke: string;
	tickFill: string;
	tooltipBg: string;
	tooltipBorder: string;
	tooltipText: string;
	axisLineStroke: string;
}

export function useChartTheme(): ChartTheme {
	const { resolvedTheme } = useTheme();
	const isDark = resolvedTheme === "dark";

	return {
		gridStroke: isDark ? "#3d4558" : "#e5e7eb",
		tickFill: isDark ? "#94a3b8" : "#666666",
		tooltipBg: isDark ? "#2d3548" : "#ffffff",
		tooltipBorder: isDark ? "#4a5568" : "#e5e7eb",
		tooltipText: isDark ? "#e8e8e8" : "#1a1a1a",
		axisLineStroke: isDark ? "#3d4558" : "#e5e7eb",
	};
}
