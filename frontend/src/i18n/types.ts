/**
 * Recursively generates dot-notation key paths from a nested object type.
 * e.g. { common: { loading: string } } → "common.loading"
 */
export type PathKeys<T, Prefix extends string = ""> = T extends string
	? Prefix
	: {
			[K in keyof T & string]: PathKeys<T[K], Prefix extends "" ? K : `${Prefix}.${K}`>;
		}[keyof T & string];

/**
 * Extracts placeholder names from a template string type.
 * e.g. "Hello {{name}}, you have {{count}} items" → "name" | "count"
 */
export type ExtractPlaceholders<S extends string> =
	S extends `${string}{{${infer Param}}}${infer Rest}` ? Param | ExtractPlaceholders<Rest> : never;

/**
 * Resolves the value type at a given dot-path in a nested object.
 */
export type PathValue<T, P extends string> = P extends `${infer K}.${infer Rest}`
	? K extends keyof T
		? PathValue<T[K], Rest>
		: never
	: P extends keyof T
		? T[P]
		: never;
