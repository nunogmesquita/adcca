import { t } from "@/i18n";

/** "Kit Futsal - Petizes"; a kit already named "Kit …" is not prefixed twice. */
export function kitLabel(name: string): string {
	return /^kit\b/i.test(name.trim()) ? name : t("admin.equipment.kitPrefix", { name });
}
