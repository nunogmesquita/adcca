import { useIsPhone } from "@/hooks/useMediaQuery";
import { Button } from "./Button";
import { ButtonLink } from "./ButtonLink";

type CreateButtonProps = Readonly<{
	/** What it creates ("Novo exercício"). On a phone it is the accessible name of the "+". */
	label: string;
}> &
	(Readonly<{ onClick: () => void; to?: never }> | Readonly<{ to: string; onClick?: never }>);

function Plus({ size }: Readonly<{ size: number }>) {
	return (
		<span className="material-symbols-outlined" style={{ fontSize: size }} aria-hidden="true">
			add
		</span>
	);
}

/**
 * The primary "create" action of a page. On a phone it is the square "+" the admin list pages
 * use, so it lines up with the other header buttons; from tablet up it shows "+ label".
 */
export function CreateButton(props: CreateButtonProps) {
	const isPhone = useIsPhone();
	const { label } = props;
	const phoneProps = isPhone ? { size: "icon" as const, "aria-label": label, title: label } : {};
	const content = isPhone ? (
		<Plus size={24} />
	) : (
		<>
			<Plus size={20} />
			{label}
		</>
	);

	if (props.to !== undefined) {
		return (
			<ButtonLink to={props.to} {...phoneProps}>
				{content}
			</ButtonLink>
		);
	}
	return (
		<Button onClick={props.onClick} {...phoneProps}>
			{content}
		</Button>
	);
}
