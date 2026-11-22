<!--
	ClientHeader: the top of every client file tab. Name, status, the main facts and dates,
	and the client actions (with their dialogs), so they stay the same on every tab.
-->
<script lang="ts">
	import { MoreHorizontal, Pencil, Plus, ShieldAlert, Target, LogOut } from 'lucide-svelte';
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import DropdownMenu from '$lib/components/ui/DropdownMenu.svelte';
	import DropdownMenuItem from '$lib/components/ui/DropdownMenuItem.svelte';
	import CreateIncidentForm from '$lib/components/forms/CreateIncidentForm.svelte';
	import CreateProgressReportModal from '$lib/components/forms/CreateProgressReportModal.svelte';
	import EditClientForm from '$lib/components/forms/EditClientForm.svelte';
	import PutClientOutOfCareForm from '$lib/components/forms/PutClientOutOfCareForm.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale, localizeHref } from '$lib/paraglide/runtime';
	import type { ClientOverviewViewModel } from '../../overview.shared';
	import { formatOverviewDate } from '../overview-date';

	interface Props {
		overview: ClientOverviewViewModel;
	}

	let { overview }: Props = $props();
	const auth = getAuthState();

	const client = $derived(overview.client);
	const status = $derived(overview.status);
	const isWaitlist = $derived(status === 'on_waiting_list');
	const isInCare = $derived(status === 'in_care');
	const name = $derived(`${client.firstName} ${client.lastName}`.trim() || m.client_profile());
	const initials = $derived(
		[client.firstName, client.lastName]
			.filter(Boolean)
			.map((part) => part.charAt(0))
			.join('')
			.toUpperCase() || 'CP'
	);

	const canLogIncident = $derived(auth.hasPermission(PERMISSIONS.CLIENT.INCIDENT_CREATE));
	const canPutOutOfCare = $derived(
		isInCare && auth.hasPermission(PERMISSIONS.CLIENT.STATUS_UPDATE)
	);

	let showPutOutOfCareForm = $state(false);
	let showCreateIncidentForm = $state(false);
	let showCreateProgressReportModal = $state(false);
	let showEditClientForm = $state(false);

	const goalsHref = $derived(localizeHref(resolve('/(app)/clients/[id]/goals', { id: client.id })));

	const statusLabels = {
		on_waiting_list: m.status_on_waiting_list(),
		scheduled_in_care: m.status_scheduled_in_care(),
		in_care: m.status_in_care(),
		scheduled_out_of_care: m.status_scheduled_out_of_care(),
		out_of_care: m.status_out_of_care()
	};
	const statusTones: Record<typeof status, BadgeTone> = {
		on_waiting_list: 'warning',
		scheduled_in_care: 'info',
		in_care: 'success',
		scheduled_out_of_care: 'brand',
		out_of_care: 'neutral'
	};

	const formatDate = (value?: string) =>
		formatOverviewDate(value, getLocale(), m.not_available_short());

	const isPast = (value?: string) => {
		if (!value) return false;
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return false;
		const startOfToday = new Date(new Date().toDateString()).getTime();
		return date.getTime() < startOfToday;
	};

	const waitlistDays = $derived.by(() => {
		if (!client.plannedInCareDate) return null;
		const since = new Date(client.plannedInCareDate);
		if (Number.isNaN(since.getTime())) return null;
		return Math.max(0, Math.floor((Date.now() - since.getTime()) / 86400000));
	});

	const meta = $derived(
		[
			client.fileNumber,
			client.locationName || m.no_location(),
			client.careType || m.general_care(),
			`${m.coordinator()}: ${client.coordinator || m.unassigned()}`
		].filter(Boolean)
	);
</script>

<header class="space-y-3">
	<div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
		<div class="flex min-w-0 items-center gap-3.5">
			<span
				class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand/10 text-base font-semibold text-brand"
				aria-hidden="true">{initials}</span
			>
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
					<h1 class="truncate text-xl font-semibold text-text">{name}</h1>
					<Badge tone={statusTones[status]} dot>{statusLabels[status]}</Badge>
				</div>
				<p class="mt-0.5 text-sm text-text-muted">{meta.join(' · ')}</p>
			</div>
		</div>

		<div class="flex shrink-0 items-center gap-2">
			<Button variant="secondary" size="sm" onclick={() => (showEditClientForm = true)}>
				<Pencil class="h-4 w-4" aria-hidden="true" />
				{m.edit()}
			</Button>
			{#if !isWaitlist}
				<Button size="sm" onclick={() => (showCreateProgressReportModal = true)}>
					<Plus class="h-4 w-4" aria-hidden="true" />
					{m.new_progress_report()}
				</Button>
			{/if}
			<DropdownMenu
				ariaLabel={m.more_actions()}
				class="h-8 w-8 justify-center rounded-control border border-border bg-surface text-text shadow-sm hover:bg-bg"
			>
				{#snippet trigger()}<MoreHorizontal class="h-4 w-4" aria-hidden="true" />{/snippet}
				{#snippet content()}
					{#if !isWaitlist && canLogIncident}
						<DropdownMenuItem
							label={m.log_incident()}
							icon={ShieldAlert}
							onclick={() => (showCreateIncidentForm = true)}
						/>
					{/if}
					<DropdownMenuItem label={m.add_goal()} icon={Target} href={goalsHref} />
					{#if canPutOutOfCare}
						<DropdownMenuItem
							label={m.put_out_of_care()}
							icon={LogOut}
							variant="destructive"
							onclick={() => (showPutOutOfCareForm = true)}
						/>
					{/if}
				{/snippet}
			</DropdownMenu>
		</div>
	</div>

	<p class="flex flex-wrap gap-x-6 gap-y-1 text-sm text-text-muted">
		{#if isWaitlist}
			<span
				>{m.waitlist_since()}
				<span class="text-text">{formatDate(client.plannedInCareDate)}</span></span
			>
			{#if waitlistDays !== null}
				<span
					>{m.days_on_waitlist()} <span class="text-text tabular-nums">{waitlistDays}</span></span
				>
			{/if}
		{:else}
			<span
				>{m.client_in_care_since()}
				<span class="text-text">{formatDate(client.plannedInCareDate)}</span></span
			>
			<span
				>{m.client_last_evaluation()}
				<span class="text-text">{formatDate(client.lastEvaluationDate)}</span></span
			>
			<span
				>{m.client_next_evaluation()}
				{#if isInCare && isPast(client.nextEvaluationDate)}
					<span class="font-medium text-error-strong"
						>{formatDate(client.nextEvaluationDate)} · {m.client_evaluation_overdue()}</span
					>
				{:else}
					<span class="text-text">{formatDate(client.nextEvaluationDate)}</span>
				{/if}
			</span>
		{/if}
	</p>
</header>

{#if isInCare}
	<PutClientOutOfCareForm
		bind:open={showPutOutOfCareForm}
		clientId={client.id}
		onSuccess={() => invalidate(`app:client:${client.id}:detail`)}
	/>
{/if}

{#if canLogIncident}
	<CreateIncidentForm
		bind:open={showCreateIncidentForm}
		preselectedClientId={client.id}
		preselectedClientDisplay={name}
		onCreated={() => invalidate(`app:client:${client.id}:detail`)}
	/>
{/if}

<CreateProgressReportModal
	bind:open={showCreateProgressReportModal}
	preselectedClientId={client.id}
	onCreated={() =>
		Promise.all([
			invalidate(`app:client:${client.id}:detail`),
			invalidate(`app:client:${client.id}:reports`)
		])}
/>

<EditClientForm
	bind:open={showEditClientForm}
	clientId={client.id}
	clientData={overview.clientDetail}
	onUpdated={() => invalidate(`app:client:${client.id}:detail`)}
/>
