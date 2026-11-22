<script lang="ts">
	import { BadgeCheck, Link, Pencil, Plus, Search, Send, UsersRound } from 'lucide-svelte';
	import { afterNavigate, goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { localizeHref } from '$lib/paraglide/runtime';
	import DataTable, { type DataTableColumn } from '$lib/components/ui/DataTable.svelte';
	import StatCard from '$lib/components/ui/StatCard.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import CreateSenderForm from '$lib/components/forms/CreateSenderForm.svelte';
	import EditSenderForm from '$lib/components/forms/EditSenderForm.svelte';
	import { m } from '$lib/paraglide/messages';
	import type { SendersLoadResult } from './+page';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	type SenderRow = SendersLoadResult['senders'][number];

	const columns: DataTableColumn[] = [
		{ key: 'name', label: m.sender() },
		{ key: 'type', label: m.type() },
		{ key: 'address', label: m.address() },
		{ key: 'city', label: m.city() },
		{ key: 'phone', label: m.phone() },
		{ key: 'kvkNumber', label: m.kvk_label() },
		{ key: 'btwNumber', label: m.btw_label() },
		{ key: 'clientsCount', label: m.clients(), numeric: true },
		{ key: 'actions', label: '', align: 'right', width: '52px' }
	];

	const sendersDataPromise = $derived.by(() => data.sendersData);
	const currentPage = $derived.by(() => data.initial.page);
	const pageSize = $derived.by(() => data.initial.pageSize);
	const appliedSearch = $derived.by(() => (data.initial.filters.search ?? '').trim());
	let searchTerm = $state('');
	let showCreateSender = $state(false);
	let showEditSender = $state(false);
	let selectedSenderId = $state<string | null>(null);

	afterNavigate(() => {
		searchTerm = appliedSearch;
	});

	const buildQuery = (pageValue: number, searchValue: string) => {
		const params = new SvelteURLSearchParams();
		params.set('page', String(pageValue));
		params.set('page_size', String(pageSize));
		if (searchValue) params.set('search', searchValue);
		return params.toString();
	};

	const updateQuery = (pageValue: number, searchValue: string) => {
		const nextQuery = buildQuery(pageValue, searchValue);
		if (page.url.searchParams.toString() === nextQuery) return;
		const pathname = localizeHref(resolve('/(app)/senders'));
		// The pathname is already produced by resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(`${pathname}?${nextQuery}`, { replaceState: true, keepFocus: true, noScroll: true });
	};

	const applySearch = () => {
		const trimmed = searchTerm.trim();
		updateQuery(1, trimmed);
	};

	const openEdit = (id: string) => {
		selectedSenderId = id;
		showEditSender = true;
	};

	const formatOptional = (value: string | null | undefined, fallback = '—') =>
		value && value.trim().length > 0 ? value : fallback;

	const formatAddress = (sender: SenderRow) => {
		const base = [sender.street, sender.houseNumber].filter(Boolean).join(' ');
		const addition = sender.houseNumberAddition?.trim() ?? '';
		return `${base}${addition ? addition : ''}`.trim();
	};

	const formatCity = (sender: SenderRow) =>
		[formatOptional(sender.postalCode, ''), formatOptional(sender.city, '')]
			.filter(Boolean)
			.join(' ')
			.trim();

	const getTypeLabel = (value: string) => {
		if (value === 'main_provider') return m.main_provider();
		if (value === 'local_authority') return m.local_authority();
		if (value === 'particular_party') return m.private_individual();
		if (value === 'healthcare_institution') return m.healthcare_institution();
		return value || '—';
	};

	const isRegistered = (sender: SenderRow) => Boolean(sender.kvkNumber || sender.btwNumber);
</script>

<svelte:head>
	<title>{m.senders_page_title()}</title>
</svelte:head>

{#snippet tableToolbar()}
	<div class="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-end">
		<div class="w-full sm:w-60">
			<Input
				type="search"
				class="pl-9"
				placeholder={m.search_senders_placeholder()}
				aria-label={m.search_senders_placeholder()}
				bind:value={searchTerm}
				onkeydown={(event) => {
					if (event.key === 'Enter') applySearch();
				}}
				onblur={applySearch}
			>
				<Search
					class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-subtle"
					aria-hidden="true"
				/>
			</Input>
		</div>
	</div>
{/snippet}

{#snippet nameCell(row: SenderRow)}
	<span
		class="block max-w-[170px] truncate font-medium whitespace-nowrap text-text"
		title={row.name}>{row.name}</span
	>
{/snippet}

{#snippet typeCell(row: SenderRow)}
	<span
		class="block max-w-[140px] truncate whitespace-nowrap text-text"
		title={getTypeLabel(row.types)}
	>
		{getTypeLabel(row.types)}
	</span>
{/snippet}

{#snippet addressCell(row: SenderRow)}
	{@const address = formatAddress(row)}
	<span
		class="block max-w-[130px] truncate whitespace-nowrap {address
			? 'text-text'
			: 'text-text-subtle'}"
		title={address || undefined}
	>
		{formatOptional(address)}
	</span>
{/snippet}

{#snippet cityCell(row: SenderRow)}
	{@const city = formatCity(row)}
	<span
		class="block max-w-[120px] truncate whitespace-nowrap {city ? 'text-text' : 'text-text-subtle'}"
		title={city || undefined}
	>
		{formatOptional(city)}
	</span>
{/snippet}

{#snippet phoneCell(row: SenderRow)}
	<span class="whitespace-nowrap tabular-nums {row.phoneNumber ? 'text-text' : 'text-text-subtle'}">
		{formatOptional(row.phoneNumber)}
	</span>
{/snippet}

{#snippet kvkNumberCell(row: SenderRow)}
	<span class="whitespace-nowrap tabular-nums {row.kvkNumber ? 'text-text' : 'text-text-subtle'}">
		{formatOptional(row.kvkNumber)}
	</span>
{/snippet}

{#snippet btwNumberCell(row: SenderRow)}
	<span class="whitespace-nowrap tabular-nums {row.btwNumber ? 'text-text' : 'text-text-subtle'}">
		{formatOptional(row.btwNumber)}
	</span>
{/snippet}

{#snippet clientCountCell(row: SenderRow)}
	<span class="text-text tabular-nums">{row.clientsCount}</span>
{/snippet}

{#snippet actionsCell(row: SenderRow)}
	<div class="flex justify-end gap-1">
		<button
			type="button"
			class="flex h-7 w-7 items-center justify-center rounded-control text-text-subtle transition hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
			title={m.edit_sender()}
			aria-label={m.edit_sender()}
			onclick={() => openEdit(row.id)}
		>
			<Pencil class="h-4 w-4" />
		</button>
	</div>
{/snippet}

{#snippet statSkeleton()}
	<div class="rounded-card border border-border bg-surface px-4 py-3 shadow-sm" aria-busy="true">
		<div class="h-3 w-24 animate-pulse rounded bg-border/70"></div>
		<div class="mt-2 h-6 w-12 animate-pulse rounded bg-border/70"></div>
		<div class="mt-2 h-3 w-32 animate-pulse rounded bg-border/70"></div>
	</div>
{/snippet}

<section class="space-y-5">
	<PageHeader title={m.senders()} description={m.senders_description()} icon={Send}>
		{#snippet actions()}
			<Button onclick={() => (showCreateSender = true)}>
				<Plus class="h-4 w-4" aria-hidden="true" />
				{m.add_sender()}
			</Button>
		{/snippet}
	</PageHeader>

	<CreateSenderForm bind:open={showCreateSender} onCreated={() => invalidate('app:senders:list')} />
	<EditSenderForm
		bind:open={showEditSender}
		senderId={selectedSenderId}
		onUpdated={() => invalidate('app:senders:list')}
	/>

	{#await sendersDataPromise}
		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
			{#each [1, 2, 3] as item (item)}
				{@render statSkeleton()}
			{/each}
		</div>

		<DataTable
			{columns}
			rows={[]}
			loading
			pagination={{
				mode: 'server',
				page: currentPage,
				pageSize,
				totalCount: 0,
				onPageChange: (nextPage) => updateQuery(nextPage, appliedSearch)
			}}
			rowKey="id"
			caption={m.sender_directory()}
			toolbar={tableToolbar}
			empty={{
				title: m.no_senders_found(),
				description: m.no_senders_description(),
				action: { label: m.add_sender(), onClick: () => (showCreateSender = true) }
			}}
			cells={{
				name: nameCell,
				type: typeCell,
				address: addressCell,
				city: cityCell,
				phone: phoneCell,
				kvkNumber: kvkNumberCell,
				btwNumber: btwNumberCell,
				clientsCount: clientCountCell,
				actions: actionsCell
			}}
		/>
	{:then sendersData}
		{@const senders = sendersData.senders}
		{@const totalClients = senders.reduce(
			(total: number, sender: SenderRow) => total + sender.clientsCount,
			0
		)}
		{@const registeredSenders = senders.filter((sender: SenderRow) => isRegistered(sender)).length}

		{#if sendersData.loadError}
			<InlineErrorBanner
				message={sendersData.loadError}
				onRetry={() => invalidate('app:senders:list')}
			/>
		{/if}

		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
			<StatCard
				label={m.total_senders()}
				value={sendersData.pagination.count}
				description={m.active_filters_scope()}
				icon={UsersRound}
			/>
			<StatCard
				label={m.clients_linked()}
				value={totalClients}
				description={m.current_page()}
				icon={Link}
				color="brand"
			/>
			<StatCard
				label={m.registered_senders()}
				value={registeredSenders}
				description={m.current_page()}
				icon={BadgeCheck}
				color="secondary"
			/>
		</div>

		<DataTable
			{columns}
			rows={senders}
			pagination={{
				mode: 'server',
				page: sendersData.pagination.page,
				pageSize: sendersData.pagination.pageSize,
				totalCount: sendersData.pagination.count,
				onPageChange: (nextPage) => updateQuery(nextPage, appliedSearch)
			}}
			rowKey="id"
			caption={m.sender_directory()}
			toolbar={tableToolbar}
			empty={{
				title: m.no_senders_found(),
				description: m.no_senders_description(),
				action: { label: m.add_sender(), onClick: () => (showCreateSender = true) }
			}}
			cells={{
				name: nameCell,
				type: typeCell,
				address: addressCell,
				city: cityCell,
				phone: phoneCell,
				kvkNumber: kvkNumberCell,
				btwNumber: btwNumberCell,
				clientsCount: clientCountCell,
				actions: actionsCell
			}}
		/>
	{/await}
</section>
