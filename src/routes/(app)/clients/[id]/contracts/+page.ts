import { listClientContracts } from '$lib/api/clients';
import type { ListClientContractsResponse } from '$lib/types/api';
import type { PageLoad } from './$types';

export interface ClientContractsLoadResult {
	rows: ListClientContractsResponse[];
	count: number;
	loadError: string | null;
}

// A client has a handful of contracts, so the tab loads them all at once (the API maximum).
const PAGE_SIZE = 100;

export const load: PageLoad = ({ params, fetch, depends }) => {
	depends(`app:client:${params.id}:contracts`);

	const contractsData: Promise<ClientContractsLoadResult> = listClientContracts(
		params.id,
		1,
		PAGE_SIZE,
		{ fetchFn: fetch }
	)
		.then((response) => ({
			rows: response.data.results,
			count: response.data.count,
			loadError: null
		}))
		.catch((error) => ({
			rows: [],
			count: 0,
			loadError: error instanceof Error ? error.message : 'Failed to load client contracts.'
		}));

	return { contractsData, clientId: params.id };
};
