/** Where the portal's buttons lead. The public flows read the portal's token, so no second code. */
export const PORTAL_ORIGIN_PARAM = "origem";
export const PORTAL_ORIGIN_VALUE = "portal";

const fromPortal = `?${PORTAL_ORIGIN_PARAM}=${PORTAL_ORIGIN_VALUE}`;

export const renewalPath = (athleteId: string) => `/inscricoes/renovacao/${athleteId}${fromPortal}`;
export const addActivityPath = (athleteId: string) =>
	`/inscricoes/adicionar/${athleteId}${fromPortal}`;
export const equipmentOrderPath = (athleteId?: string) =>
	athleteId
		? `/inscricoes/equipamentos/${athleteId}${fromPortal}`
		: `/inscricoes/equipamentos${fromPortal}`;

export const childPath = (athleteId: string) => `/encarregado/filhos/${athleteId}`;
export const invoicePath = (invoiceId: string) => `/encarregado/pagamentos/${invoiceId}`;
