<script lang="ts">
	import { Inbox, UsersRound, ShieldAlert, BadgeEuro } from 'lucide-svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Toast from '$lib/components/ui/Toast.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import AccessDenied from '$lib/components/ui/AccessDenied.svelte';
	import StatCard from '$lib/components/ui/StatCard.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	let toastMessage = $state<string | null>(null);
	let toastType = $state<'success' | 'warning' | 'error'>('success');

	const showToast = (type: 'success' | 'warning' | 'error') => {
		toastType = type;
		toastMessage = {
			success: 'Client saved',
			warning: 'Contract ends in 6 days',
			error: 'Could not save client'
		}[type];
	};
</script>

<Section
	id="feedback"
	title="Feedback & states"
	files="ui/Toast, InlineErrorBanner, EmptyState, AccessDenied, StatCard"
>
	<Specimen label="Toast">
		<div class="flex flex-wrap gap-3">
			<Button variant="ghost" onclick={() => showToast('success')}>Success</Button>
			<Button variant="ghost" onclick={() => showToast('warning')}>Warning</Button>
			<Button variant="ghost" onclick={() => showToast('error')}>Error</Button>
		</div>
	</Specimen>

	<Specimen label="InlineErrorBanner">
		<InlineErrorBanner message="The server did not respond." onRetry={() => {}} />
	</Specimen>

	<Specimen label="EmptyState: default / dashed / subtle" wide>
		<div class="grid gap-4 lg:grid-cols-3">
			<EmptyState
				icon={Inbox}
				title="No clients yet"
				description="Clients you add appear here."
				primaryAction={{ label: 'Add client', onclick: () => {} }}
			/>
			<EmptyState
				icon={Inbox}
				title="No results"
				description="Try other filters."
				variant="dashed"
			/>
			<EmptyState title="Nothing here" variant="subtle" size="sm" />
		</div>
	</Specimen>

	<Specimen label="AccessDenied">
		<AccessDenied />
	</Specimen>

	<Specimen label="StatCard">
		<div class="grid gap-3 sm:grid-cols-2">
			<StatCard label="Clients" value={184} description="126 in care" icon={UsersRound} />
			<StatCard label="In care" value={126} icon={UsersRound} color="emerald" />
			<StatCard label="Incidents" value={6} icon={ShieldAlert} color="rose" />
			<StatCard label="Outstanding" value="€42.9k" icon={BadgeEuro} color="brand" />
		</div>
	</Specimen>
</Section>

<Toast message={toastMessage} type={toastType} onClose={() => (toastMessage = null)} />
