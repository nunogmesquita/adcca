import { useTheme } from "@/contexts/ThemeContext";
import { t } from "@/i18n";
import { ICONS, Icon } from "./Icon";
import { ToggleSwitch } from "./ToggleSwitch";

export function ThemeToggle() {
	const { resolvedTheme, setTheme } = useTheme();
	const isDark = resolvedTheme === "dark";

	return (
		<div className="flex items-center gap-2">
			<Icon
				name={ICONS.lightTheme}
				size={18}
				className={`transition-colors ${isDark ? "text-text-muted" : "text-amber-500"}`}
			/>
			<ToggleSwitch
				checked={isDark}
				onChange={(checked) => setTheme(checked ? "dark" : "light")}
				aria-label={t("common.theme.toggle")}
			/>
			<Icon
				name={ICONS.darkTheme}
				size={18}
				className={`transition-colors ${isDark ? "text-blue-400" : "text-text-muted"}`}
			/>
		</div>
	);
}
