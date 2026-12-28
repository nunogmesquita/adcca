let under: Promise<unknown> = Promise.resolve();

/** Notes a plan being saved, which goes on after its page is left. */
export function trackPlanSave(run: Promise<unknown>): void {
	under = Promise.allSettled([under, run]);
}

/** Once every plan save under way has ended, so what is read next includes it. */
export async function planSavesSettled(): Promise<void> {
	await under;
}
