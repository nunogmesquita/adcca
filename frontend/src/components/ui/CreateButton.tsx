import { useIsPhone } from "@/hooks/useMediaQuery";
import { Button } from "./Button";
import { ButtonLink } from "./ButtonLink";
import { Icon } from "./Icon";

type CreateButtonProps = Readonly<{
	/** What it creates ("Novo exercício"). On a phone it is the accessible name of the "+". */
	label: string;
	/** Creates something in one section of a page: outlined, and it keeps its label on a phone. */
	inSection?: boolean;
}> &
	(
		| Readonly<{ onClick: () => void; disabled?: boolean; to?: never }>
		| Readonly<{ to: string; onClick?: never }>
	);

function Plus({ size }: Readonly<{ size: number }>) {
	return <Icon name="add" size={size} />;
}

/**
 * The primary "create" action of a page. On a phone it is the square "+" the admin list pages
 * use, so it lines up with the other header buttons; from tablet up it shows "+ label". Inside a
 * section it is outlined, so the page keeps one red button.
 */
export function CreateButton(props: CreateButtonProps) {
	const isPhone = useIsPhone();
	const { label, inSection = false } = props;
	const variant = inSection ? "outline" : "primary";
	const square = isPhone && !inSection;
	const phoneProps = square ? { size: "icon" as const, "aria-label": label, title: label } : {};
	const content = square ? (
		<Plus size={24} />
	) : (
		<>
			<Plus size={20} />
			{label}
		</>
	);

	if (props.to !== undefined) {
		return (
			<ButtonLink to={props.to} variant={variant} {...phoneProps}>
				{content}
			</ButtonLink>
		);
	}
	return (
		<Button onClick={props.onClick} disabled={props.disabled} variant={variant} {...phoneProps}>
			{content}
		</Button>
	);
}
