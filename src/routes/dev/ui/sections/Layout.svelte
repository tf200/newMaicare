<script lang="ts">
	import { Plus, UsersRound, Download } from 'lucide-svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';
</script>

<Section id="layout" title="Page header & card" files="ui/PageHeader.svelte, ui/Card.svelte">
	<Specimen label="PageHeader with icon and actions" wide>
		<div class="bg-bg p-4">
			<PageHeader
				title="Clients"
				description="Central client index for all statuses, locations and care tracks."
				icon={UsersRound}
			>
				{#snippet actions()}
					<Button variant="secondary"><Download class="h-4 w-4" /> Export</Button>
					<Button><Plus class="h-4 w-4" /> New client</Button>
				{/snippet}
			</PageHeader>
		</div>
	</Specimen>

	<Specimen label="PageHeader, title only">
		<div class="bg-bg p-4">
			<PageHeader title="Settings" />
		</div>
	</Specimen>

	<Specimen label="Card with header, count and action">
		<div class="bg-bg p-4">
			<Card title="Active goals" count={4} description="Goals for the current care plan.">
				{#snippet actions()}
					<Button variant="ghost">View all</Button>
				{/snippet}
				<p class="text-sm text-text-muted">Card content goes here.</p>
			</Card>
		</div>
	</Specimen>

	<Specimen label="Card without padding (for tables)">
		<div class="bg-bg p-4">
			<Card title="Recent incidents" count={42} padding="none">
				<ul class="divide-y divide-border text-sm">
					<li class="px-5 py-3">Row one</li>
					<li class="px-5 py-3">Row two</li>
				</ul>
			</Card>
		</div>
	</Specimen>

	<Specimen label="Card, no header">
		<div class="bg-bg p-4">
			<Card><p class="text-sm text-text-muted">Just content.</p></Card>
		</div>
	</Specimen>
</Section>
