import { m } from '$lib/paraglide/messages';
import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
import type { ClientDetailLoadResult } from '../+layout';

/**
 * Breadcrumbs for a client file tab: Home › Clients › {client name} › {tab}.
 * The client name comes from the layout's client data once it has loaded.
 * Call it during component setup.
 */
export function useClientBreadcrumbs(
	getClientId: () => string,
	getClientData: () => Promise<ClientDetailLoadResult> | undefined,
	tabLabel: () => string
) {
	const breadcrumbs = getBreadcrumbsState();
	let clientName = $state('');

	$effect(() => {
		let cancelled = false;
		clientName = '';
		void getClientData()?.then((result) => {
			if (!cancelled) clientName = result.clientName;
		});
		return () => {
			cancelled = true;
		};
	});

	$effect(() => {
		breadcrumbs.items = [
			{ label: m.breadcrumb_home(), href: '/dashboard' },
			{ label: m.clients(), href: '/clients' },
			{
				label: clientName || m.breadcrumb_client_detail(),
				href: `/clients/${getClientId()}`
			},
			{ label: tabLabel() }
		];
		return () => {
			breadcrumbs.items = [];
		};
	});
}
