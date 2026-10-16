import { Alert } from "../../../components/ui";

interface FormErrorProps {
	message?: string | null;
}

/**
 * Consistent error banner for admin forms.
 * Renders nothing when message is falsy.
 */
export function FormError({ message }: Readonly<FormErrorProps>) {
	if (!message) return null;

	return <Alert className="mb-4">{message}</Alert>;
}
