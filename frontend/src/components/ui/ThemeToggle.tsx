import { FiMoon, FiSun } from "react-icons/fi";
import { useTheme } from "@/contexts/ThemeContext";
import { t } from "@/i18n";
import { ToggleSwitch } from "./ToggleSwitch";

export function ThemeToggle() {
	const { resolvedTheme, setTheme } = useTheme();
	const isDark = resolvedTheme === "dark";

	return (
		<div className="flex items-center gap-2">
			<FiSun
				className={`h-4 w-4 transition-colors ${isDark ? "text-text-muted" : "text-amber-500"}`}
				aria-hidden="true"
			/>
			<ToggleSwitch
				checked={isDark}
				onChange={(checked) => setTheme(checked ? "dark" : "light")}
				aria-label={t("common.theme.toggle")}
			/>
			<FiMoon
				className={`h-4 w-4 transition-colors ${isDark ? "text-blue-400" : "text-text-muted"}`}
				aria-hidden="true"
			/>
		</div>
	);
}
