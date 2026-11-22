<script lang="ts">
	import { Plus, UsersRound, Download } from 'lucide-svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Tabs from '$lib/components/ui/Tabs.svelte';
	import TabNav from '$lib/components/ui/TabNav.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	let tab = $state('todo');
</script>

<Section
	id="layout"
	title="Page header, card & tabs"
	files="ui/PageHeader.svelte, ui/Card.svelte, ui/Tabs.svelte, ui/TabNav.svelte"
>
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
	<Specimen label="Tabs in a card, with counts and a tag" wide>
		<div class="bg-bg p-4">
			<div class="rounded-card border border-border bg-surface shadow-sm">
				<Tabs
					bind:value={tab}
					label="Evaluations"
					listClass="px-3"
					items={[
						{
							value: 'todo',
							label: 'To do',
							count: 5,
							tag: { label: '2 critical', tone: 'error' }
						},
						{ value: 'drafts', label: 'Drafts', count: 16 },
						{ value: 'submitted', label: 'Submitted', count: 11 }
					]}
				>
					<p class="p-5 text-sm text-text-muted">Content of the "{tab}" tab.</p>
				</Tabs>
			</div>
		</div>
	</Specimen>
	<Specimen label="TabNav: tabs that are links to sub-pages (client file)" wide>
		<div class="bg-bg p-4">
			<TabNav
				label="Client file"
				items={[
					{ href: '#overview', label: 'Overview', active: true },
					{ href: '#goals', label: 'Goals', active: false },
					{ href: '#reports', label: 'Progress reports', count: 4, active: false },
					{ href: '#contracts', label: 'Contracts', count: 1, active: false }
				]}
			/>
		</div>
	</Specimen>
</Section>
