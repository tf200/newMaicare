<!--
	Needs attention: the next step for the client's status first, then every open alert,
	each with a button to the place where it gets fixed.
-->
<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import {
		Activity,
		AlertTriangle,
		CalendarClock,
		FileWarning,
		ScrollText,
		Target,
		UserRoundX,
		ShieldAlert
	} from 'lucide-svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import PutClientInCareForm from '$lib/components/forms/PutClientInCareForm.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { getAuthState } from '$lib/state/auth.svelte';
	import type { GetClientCoordinator } from '$lib/types/api';
	import { m } from '$lib/paraglide/messages';
	import { getLocale, localizeHref } from '$lib/paraglide/runtime';
	import type { ClientOverviewData, ClientOverviewStatus } from '../../overview.shared';
	import { formatOverviewDate } from '../overview-date';

	interface Props {
		client: ClientOverviewData;
		status: ClientOverviewStatus;
		coordinator: GetClientCoordinator | null;
	}

	let { client, status, coordinator }: Props = $props();
	const auth = getAuthState();
	let showPutInCareForm = $state(false);

	const formatDate = (value?: string) =>
		formatOverviewDate(value, getLocale(), m.not_available_short());

	const canPutInCare = $derived(
		auth.hasPermission(PERMISSIONS.CLIENT.STATUS_UPDATE) &&
			auth.hasPermission(PERMISSIONS.CLIENT.INVOLVED_EMPLOYEE_VIEW)
	);

	const tabHref = (tab: 'documents' | 'goals' | 'reports' | 'contracts' | 'involved-employees') => {
		const id = client.id;
		switch (tab) {
			case 'documents':
				return localizeHref(resolve('/(app)/clients/[id]/documents', { id }));
			case 'goals':
				return localizeHref(resolve('/(app)/clients/[id]/goals', { id }));
			case 'reports':
				return localizeHref(resolve('/(app)/clients/[id]/reports', { id }));
			case 'contracts':
				return localizeHref(resolve('/(app)/clients/[id]/contracts', { id }));
			case 'involved-employees':
				return localizeHref(resolve('/(app)/clients/[id]/involved-employees', { id }));
		}
	};

	const nextStep = $derived.by(() => {
		switch (status) {
			case 'on_waiting_list':
				return {
					title: m.whats_next_move_client_title(),
					description: m.whats_next_move_client_description(),
					action: m.whats_next_move_client_action(),
					href: null
				};
			case 'scheduled_in_care':
				return {
					title: m.whats_next_onboarding_title(),
					description: m.whats_next_onboarding_description({
						date: formatDate(client.plannedInCareDate)
					}),
					action: m.whats_next_onboarding_action(),
					href: tabHref('documents')
				};
			case 'in_care':
				return {
					title: m.whats_next_evaluation_title(),
					description: m.whats_next_evaluation_description({
						date: formatDate(client.nextEvaluationDate)
					}),
					action: m.whats_next_evaluation_action(),
					href: tabHref('goals')
				};
			case 'scheduled_out_of_care':
				return {
					title: m.whats_next_discharge_title(),
					description: m.whats_next_discharge_description({
						date: formatDate(client.plannedOutOfCareDate)
					}),
					action: m.whats_next_discharge_action(),
					href: tabHref('reports')
				};
			case 'out_of_care':
				return {
					title: m.whats_next_archive_title(),
					description: m.whats_next_archive_description(),
					action: m.whats_next_archive_action(),
					href: tabHref('reports')
				};
			default:
				return null;
		}
	});

	// Where each alert gets fixed. Alerts without a place only show their text.
	const alertTarget = (code: string) => {
		switch (code) {
			case 'missing_active_contract':
			case 'contract_ends_soon':
				return { href: tabHref('contracts'), label: m.contracts(), icon: ScrollText };
			case 'evaluation_overdue':
			case 'evaluation_due_soon':
			case 'discharge_due_missing_final_evaluation':
				return { href: tabHref('goals'), label: m.goals(), icon: CalendarClock };
			case 'missing_goals':
				return { href: tabHref('goals'), label: m.goals(), icon: Target };
			case 'missing_coordinator':
				return {
					href: tabHref('involved-employees'),
					label: m.involved_employees(),
					icon: UserRoundX
				};
			case 'missing_documents':
				return { href: '#required-documents', label: m.required_documents(), icon: FileWarning };
			case 'has_incidents':
				return { href: null, label: '', icon: ShieldAlert };
			default:
				return { href: null, label: '', icon: AlertTriangle };
		}
	};

	const toneClasses = {
		danger: 'bg-error/10 text-error-strong',
		warning: 'bg-warning/10 text-warning-strong',
		brand: 'bg-brand/10 text-brand'
	};
</script>

{#snippet linkButton(href: string, label: string)}
	<!-- Hrefs are built with resolve() and localizeHref(), or are an in-page anchor. -->
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<a
		{href}
		data-sveltekit-preload-data="hover"
		class="inline-flex h-7 shrink-0 items-center rounded-control border border-border bg-surface px-3 text-xs font-semibold whitespace-nowrap text-text shadow-sm transition-colors hover:bg-bg focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
	>
		{label}
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/snippet}

<Card
	title={m.client_overview_attention()}
	count={client.alerts.length > 0 ? client.alerts.length : undefined}
	padding="none"
>
	<ul class="divide-y divide-border/60">
		{#if nextStep}
			<li class="flex items-center gap-3 px-5 py-3">
				<span
					class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand"
				>
					<Activity class="h-4 w-4" aria-hidden="true" />
				</span>
				<div class="min-w-0 flex-1">
					<p class="text-sm font-medium text-text">{nextStep.title}</p>
					<p class="text-xs text-text-muted">{nextStep.description}</p>
				</div>
				{#if status === 'on_waiting_list'}
					{#if canPutInCare}
						<Button
							variant="secondary"
							size="sm"
							class="h-7! shrink-0"
							onclick={() => (showPutInCareForm = true)}
						>
							{nextStep.action}
						</Button>
					{/if}
				{:else if nextStep.href}
					{@render linkButton(nextStep.href, nextStep.action)}
				{/if}
			</li>
		{/if}
		{#each client.alerts as alert (alert.id)}
			{@const target = alertTarget(alert.id)}
			<li class="flex items-center gap-3 px-5 py-3">
				<span
					class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full {toneClasses[
						alert.tone
					]}"
				>
					<target.icon class="h-4 w-4" aria-hidden="true" />
				</span>
				<p class="min-w-0 flex-1 text-sm text-text">{alert.label}</p>
				{#if target.href}
					{@render linkButton(target.href, target.label)}
				{/if}
			</li>
		{/each}
	</ul>
</Card>

{#if status === 'on_waiting_list'}
	<PutClientInCareForm
		bind:open={showPutInCareForm}
		clientId={client.id}
		coordinatorSnapshot={coordinator}
		onSuccess={() =>
			Promise.all([
				invalidate(`app:client:${client.id}:detail`),
				invalidate(`app:client:${client.id}:involved-employees`)
			])}
	/>
{/if}
