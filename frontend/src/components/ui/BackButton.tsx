import { t } from "@/i18n";
import { Button } from "./Button";
import { ButtonLink } from "./ButtonLink";
import { ICONS, Icon } from "./Icon";

type BackButtonProps = {
	readonly label?: string;
	readonly disabled?: boolean;
} & (
	| { readonly to: string; readonly onClick?: never }
	| { readonly onClick: () => void; readonly to?: never }
);

/** Its text lines up with the content above, whatever the padding that frames its hover. */
const ALIGNED = "-ml-5 w-fit";

/**
 * The Voltar of the public forms, at the bottom left of a screen. Goes to a page ([to]) or runs an
 * action ([onClick]). Admin pages use BackLink, above the page title.
 */
export function BackButton({ label = t("common.back"), disabled, to, onClick }: BackButtonProps) {
	if (to !== undefined) {
		return (
			<ButtonLink to={to} variant="ghost" className={ALIGNED}>
				<Icon name={ICONS.back} size={18} />
				{label}
			</ButtonLink>
		);
	}
	return (
		<Button variant="ghost" onClick={onClick} disabled={disabled} className={ALIGNED}>
			<Icon name={ICONS.back} size={18} />
			{label}
		</Button>
	);
}
