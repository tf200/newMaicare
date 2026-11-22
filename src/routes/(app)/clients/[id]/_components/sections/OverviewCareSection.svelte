<!-- Contract and intake facts in one card ("Financing & contract" + "Intake summary"). -->
<script lang="ts">
	import Badge from '$lib/components/ui/Badge.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import { m } from '$lib/paraglide/messages';
	import type { ClientOverviewData } from '../../overview.shared';
	import OverviewFact from './OverviewFact.svelte';

	interface Props {
		contractSummary: ClientOverviewData['contractSummary'];
		intakeSummary: ClientOverviewData['intakeSummary'];
	}

	let { contractSummary, intakeSummary }: Props = $props();

	const dayUnit = (count: number) => (count === 1 ? m.day_lower() : m.days_lower());
</script>

<Card title={m.care_and_contract()} padding="none">
	<dl class="divide-y divide-border/60">
		{#if contractSummary}
			<OverviewFact label={m.contract()}>
				<Badge tone={contractSummary.active ? 'success' : 'error'} dot class="whitespace-normal!"
					>{contractSummary.status}</Badge
				>
			</OverviewFact>
			<OverviewFact label={m.financing()}>
				{contractSummary.financing ?? m.not_available_short()}
			</OverviewFact>
			{#if contractSummary.daysUntilContractEnd !== undefined}
				{@const days = contractSummary.daysUntilContractEnd}
				<OverviewFact label={m.contract_ends_in()}>
					{#if days >= 0}
						{m.contract_days_remaining({ count: days, unit: dayUnit(days) })}
					{:else}
						<span class="text-error-strong"
							>{m.contract_expired_days_ago({ count: -days, unit: dayUnit(-days) })}</span
						>
					{/if}
				</OverviewFact>
			{/if}
		{:else}
			<OverviewFact label={m.contract()}>
				<span class="text-text-muted">{m.no_contract_data_available()}</span>
			</OverviewFact>
		{/if}

		{#if intakeSummary}
			<OverviewFact label={m.conclusion()}>{intakeSummary.conclusion}</OverviewFact>
			<OverviewFact label={m.self_reliance()}>
				<div class="flex items-center gap-2">
					<div
						class="h-1.5 flex-1 overflow-hidden rounded-full bg-border/70"
						role="progressbar"
						aria-label={m.self_reliance()}
						aria-valuemin="0"
						aria-valuemax="100"
						aria-valuenow={intakeSummary.selfReliance}
					>
						<div
							class="h-full rounded-full bg-brand"
							style="width: {intakeSummary.selfReliance}%"
						></div>
					</div>
					<span class="text-text-muted tabular-nums">{intakeSummary.selfReliance}/100</span>
				</div>
			</OverviewFact>
			<OverviewFact label={m.growth_areas()}>
				{intakeSummary.lowestTopics.length > 0
					? intakeSummary.lowestTopics.join(', ')
					: m.no_growth_areas()}
			</OverviewFact>
		{:else}
			<OverviewFact label={m.intake_summary()}>
				<span class="text-text-muted">{m.no_intake_summary()}</span>
			</OverviewFact>
		{/if}
	</dl>
</Card>
