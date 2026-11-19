import { useSearchParams } from "react-router";
import {
	FESTIVITY_PARAM,
	type Festivity,
	festivityOn,
	parseFestivityOverride,
} from "@/utils/festivity";

/**
 * Today's festivity, or the one `?festa=natal|pascoa|nenhuma` forces, so the festive pages can be
 * previewed any time of year.
 */
export function useFestivity(): Festivity | null {
	const [searchParams] = useSearchParams();
	const forced = parseFestivityOverride(searchParams.get(FESTIVITY_PARAM));
	return forced === undefined ? festivityOn(new Date()) : forced;
}
