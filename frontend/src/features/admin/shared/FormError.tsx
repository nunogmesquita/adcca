import { useEffect, useRef } from "react";
import { Alert } from "../../../components/ui";

interface FormErrorProps {
	message?: string | null;
}

/**
 * Consistent error banner for admin forms.
 * Renders nothing when message is falsy. The banner sits above the form, so a new message scrolls
 * it into view: after submitting a long form the admin would otherwise never see it.
 */
export function FormError({ message }: Readonly<FormErrorProps>) {
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (message) ref.current?.scrollIntoView?.({ behavior: "smooth", block: "center" });
	}, [message]);

	if (!message) return null;

	return (
		<div ref={ref}>
			<Alert className="mb-4">{message}</Alert>
		</div>
	);
}
