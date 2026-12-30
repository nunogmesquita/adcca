import { Button, EmptyState, Icon } from "@/components/ui";

interface NoEditionProps {
	message: string;
	createLabel: string;
	onCreate: () => void;
}

/** Shown in place of a camp's bookings while the season has no edition to book. */
export function NoEdition({ message, createLabel, onCreate }: Readonly<NoEditionProps>) {
	return (
		<div className="mt-6 rounded-xl border border-border bg-surface p-8 text-center">
			<EmptyState variant="section" message={message} />
			<Button className="mt-4" onClick={onCreate}>
				<Icon name="add" />
				{createLabel}
			</Button>
		</div>
	);
}
