<script lang="ts">
	import type { ClientOverviewData } from '../../overview.shared';
	import OverviewCareSection from './OverviewCareSection.svelte';
	import OverviewContactsSection from './OverviewContactsSection.svelte';
	import OverviewDocumentsSection from './OverviewDocumentsSection.svelte';
	import OverviewProfileSection from './OverviewProfileSection.svelte';
	import OverviewSchoolWorkSection from './OverviewSchoolWorkSection.svelte';

	interface Props {
		client: ClientOverviewData;
	}

	let { client }: Props = $props();
</script>

<div class="space-y-6">
	<OverviewProfileSection {client} />
	<OverviewCareSection
		contractSummary={client.contractSummary}
		intakeSummary={client.intakeSummary}
	/>
	{#if client.education || client.work}
		<OverviewSchoolWorkSection education={client.education} work={client.work} />
	{/if}
	<OverviewContactsSection clientId={client.id} contacts={client.contacts} />
	<OverviewDocumentsSection clientId={client.id} documentsChecklist={client.documentsChecklist} />
</div>
