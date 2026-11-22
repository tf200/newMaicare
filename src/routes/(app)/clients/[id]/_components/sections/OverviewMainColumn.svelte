<script lang="ts">
	import OverviewAttentionSection from './OverviewAttentionSection.svelte';
	import OverviewGoalsSection from './OverviewGoalsSection.svelte';
	import OverviewTimelineSection from './OverviewTimelineSection.svelte';
	import type { GetClientCoordinator } from '$lib/types/api';
	import type { ClientOverviewData, ClientOverviewStatus } from '../../overview.shared';

	interface Props {
		client: ClientOverviewData;
		status: ClientOverviewStatus;
		coordinator: GetClientCoordinator | null;
	}

	let { client, status, coordinator }: Props = $props();
</script>

<div class="min-w-0 space-y-6">
	<OverviewAttentionSection {client} {status} {coordinator} />
	<OverviewGoalsSection clientId={client.id} goals={client.goals} />
	<OverviewTimelineSection clientId={client.id} timeline={client.timeline} />
</div>
