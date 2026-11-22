<!-- Education and work facts in one card. -->
<script lang="ts">
	import Card from '$lib/components/ui/Card.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import type { ClientOverviewData } from '../../overview.shared';
	import { formatOverviewDate } from '../overview-date';
	import OverviewFact from './OverviewFact.svelte';

	interface Props {
		education: ClientOverviewData['education'];
		work: ClientOverviewData['work'];
	}

	let { education, work }: Props = $props();

	const formatDate = (value?: string | null) =>
		formatOverviewDate(value ?? undefined, getLocale(), m.not_available_short());
</script>

{#snippet contactLines(phone: string | null, email: string | null)}
	{#if phone}<span class="block text-text-muted">{phone}</span>{/if}
	{#if email}<span class="block truncate text-text-muted" title={email}>{email}</span>{/if}
{/snippet}

<Card title={m.school_and_work()} padding="none">
	<dl class="divide-y divide-border/60">
		{#if education}
			<OverviewFact label={m.education_section()}>
				{#if education.currentlyEnrolled}
					{[education.institution, education.level].filter(Boolean).join(' · ')}
				{:else}
					<span class="text-text-muted">{m.not_enrolled()}</span>
				{/if}
			</OverviewFact>
			{#if education.mentorName}
				<OverviewFact label={m.mentor()}>
					{education.mentorName}
					{@render contactLines(education.mentorPhone, education.mentorEmail)}
				</OverviewFact>
			{/if}
			{#if education.additionalNotes}
				<OverviewFact label={m.additional_notes()}>{education.additionalNotes}</OverviewFact>
			{/if}
		{/if}
		{#if work}
			<OverviewFact label={m.work_section()}>
				{#if work.currentlyEmployed}
					{[work.currentPosition, work.currentEmployer].filter(Boolean).join(' · ') || m.yes()}
					{#if work.startDate}
						<span class="block text-text-muted"
							>{m.since_date({ date: formatDate(work.startDate) })}</span
						>
					{/if}
					{@render contactLines(work.employerPhone, work.employerEmail)}
				{:else}
					<span class="text-text-muted">{m.not_employed()}</span>
				{/if}
			</OverviewFact>
			{#if work.additionalNotes}
				<OverviewFact label={m.additional_notes()}>{work.additionalNotes}</OverviewFact>
			{/if}
		{/if}
	</dl>
</Card>
