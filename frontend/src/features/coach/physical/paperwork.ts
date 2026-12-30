import {
	EMD_STATUSES,
	type EmdStatus,
	fetchEmd,
	fetchModelo2,
	MODELO2_STATUSES,
	type Modelo2Status,
	saveEmd,
	saveModelo2,
} from "@/api/coachPhysical";
import { t } from "@/i18n";

/** Whether a piece of paperwork applies to an athlete, and where it stands this season. */
export interface PaperworkState<S extends string> {
	readonly applies: boolean;
	readonly status: S;
}

/** A piece of season paperwork: its states in order, and how they are read and saved. */
export interface Paperwork<S extends string> {
	/** Its kind in the shared status map, and its texts under `coach.physical`. */
	readonly kind: "emd" | "modelo2";
	readonly statuses: readonly S[];
	readonly label: (status: S) => string;
	readonly load: (athleteId: string) => Promise<PaperworkState<S>>;
	readonly save: (athleteId: string, status: S) => Promise<PaperworkState<S>>;
}

/** The exame médico-desportivo: to do, done but unsigned, or done. */
export const EMD: Paperwork<EmdStatus> = {
	kind: "emd",
	statuses: EMD_STATUSES,
	label: (status) => t(`coach.physical.emd.states.${status}`),
	load: fetchEmd,
	save: (athleteId, status) => saveEmd(athleteId, { status }),
};

/** The Modelo 2 of a Futsal player: still to hand in, or handed in. */
export const MODELO2: Paperwork<Modelo2Status> = {
	kind: "modelo2",
	statuses: MODELO2_STATUSES,
	label: (status) => t(`coach.physical.modelo2.states.${status}`),
	load: fetchModelo2,
	save: (athleteId, status) => saveModelo2(athleteId, { status }),
};
