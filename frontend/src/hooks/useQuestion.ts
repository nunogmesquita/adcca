import { useRef, useState } from "react";

/**
 * A question asked halfway through something, such as a save: `ask` shows it and resolves with the
 * answer. The page draws its dialog while `asked` is not null and passes the choice to `answer`.
 */
export function useQuestion<About, Answer = boolean>() {
	const [asked, setAsked] = useState<About | null>(null);
	const resolve = useRef<((answer: Answer) => void) | null>(null);
	return {
		/** What is being asked about; null while there is no question. */
		asked,
		ask: (about: About) =>
			new Promise<Answer>((settle) => {
				resolve.current = settle;
				setAsked(about);
			}),
		answer: (answer: Answer) => {
			resolve.current?.(answer);
			resolve.current = null;
			setAsked(null);
		},
	};
}
