import { type ComponentType, lazy } from "react";

/**
 * A page that downloads on first visit: [load] imports its module and [name] picks the export.
 * Render it inside a Suspense boundary.
 */
export function lazyPage<K extends string, M extends Record<K, ComponentType>>(
	load: () => Promise<M>,
	name: K,
) {
	return lazy(() => load().then((module) => ({ default: module[name] })));
}
