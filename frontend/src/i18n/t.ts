import { pt } from "./pt";
import type { ExtractPlaceholders, PathKeys, PathValue } from "./types";

type TranslationKeys = PathKeys<typeof pt>;

type Params<K extends TranslationKeys> =
	PathValue<typeof pt, K> extends infer V
		? V extends string
			? ExtractPlaceholders<V> extends never
				? never
				: Record<ExtractPlaceholders<V>, string | number>
			: never
		: never;

/**
 * Translate a key with optional placeholder interpolation.
 *
 * Usage:
 *   t("common.loading")                         → "A carregar..."
 *   t("common.errorGeneric", { action: "guardar" }) → "Erro ao guardar."
 */
export function t<K extends TranslationKeys>(
	key: K,
	...args: Params<K> extends never ? [] : [params: Params<K>]
): string {
	const parts = key.split(".");
	let value: unknown = pt;

	for (const part of parts) {
		if (value === null || value === undefined || typeof value !== "object") {
			return key;
		}
		value = (value as Record<string, unknown>)[part];
	}

	if (typeof value !== "string") {
		return key;
	}

	const params = args[0];
	if (!params) return value;

	return value.replace(/\{\{(\w+)}}/g, (_, placeholder: string) => {
		const replacement = (params as Record<string, string | number>)[placeholder];
		return replacement !== undefined ? String(replacement) : `{{${placeholder}}}`;
	});
}
