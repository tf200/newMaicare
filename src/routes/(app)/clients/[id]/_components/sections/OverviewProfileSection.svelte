<script lang="ts">
	import Badge from '$lib/components/ui/Badge.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import { m } from '$lib/paraglide/messages';
	import type { ClientOverviewData } from '../../overview.shared';
	import OverviewFact from './OverviewFact.svelte';

	interface Props {
		client: ClientOverviewData;
	}

	let { client }: Props = $props();

	const ageText = $derived(
		client.age === null
			? m.not_available_short()
			: client.age === 1
				? m.age_year()
				: m.age_years({ age: client.age })
	);
</script>

<Card title={m.client_profile()} padding="none">
	<dl class="divide-y divide-border/60">
		<OverviewFact label={m.gender_and_age()}>{client.gender ?? m.unknown()}, {ageText}</OverviewFact
		>
		<OverviewFact label={m.bsn()}>
			<span class="tabular-nums">{client.maskedBsn}</span>
			{#if client.bsnVerifiedByName}
				<span class="block text-xs text-text-muted"
					>{m.bsn_verified_by()} {client.bsnVerifiedByName}</span
				>
			{:else}
				<Badge tone="error" class="ml-1.5">{m.unverified()}</Badge>
			{/if}
		</OverviewFact>
		<OverviewFact label={m.address()}>
			{client.address}
			{#if client.cityLine}<span class="block text-text-muted">{client.cityLine}</span>{/if}
		</OverviewFact>
		<OverviewFact label={m.sender_referrer()}>
			{client.senderName || m.unknown_sender()}
			{#if client.phone}
				<a href="tel:{client.phone}" class="block text-text-muted hover:text-brand hover:underline"
					>{client.phone}</a
				>
			{/if}
			{#if client.email}
				<a
					href="mailto:{client.email}"
					class="block truncate text-text-muted hover:text-brand hover:underline"
					title={client.email}>{client.email}</a
				>
			{/if}
		</OverviewFact>
	</dl>
</Card>
