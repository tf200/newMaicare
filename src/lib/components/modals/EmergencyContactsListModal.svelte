<script lang="ts">
	import { Mail, Phone, Users, MapPin } from 'lucide-svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import { m } from '$lib/paraglide/messages';
	import { listClientEmergencyContacts } from '$lib/api/clients';
	import type { CreateClientEmergencyContactResponse } from '$lib/types/api';
	import Modal from '$lib/components/ui/Modal.svelte';

	interface Props {
		open?: boolean;
		clientId: string;
	}

	let { open = $bindable(false), clientId }: Props = $props();

	let contacts = $state<CreateClientEmergencyContactResponse[]>([]);
	let loading = $state(false);
	let error = $state('');
	let search = $state('');
	let totalCount = $state(0);
	let page = $state(1);
	let hasMore = $state(false);
	let searchTimer: ReturnType<typeof setTimeout> | null = null;

	const pageSize = 10;

	async function fetchContacts() {
		loading = true;
		error = '';
		try {
			const response = await listClientEmergencyContacts(clientId, {
				page,
				page_size: pageSize,
				search: search.trim() || undefined
			});
			const data = response.data;
			contacts = data.results;
			totalCount = data.count;
			hasMore = data.next != null;
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to load contacts';
		} finally {
			loading = false;
		}
	}

	function scheduleSearch() {
		if (searchTimer) clearTimeout(searchTimer);
		searchTimer = setTimeout(() => {
			page = 1;
			void fetchContacts();
		}, 300);
	}

	function nextPage() {
		page++;
		void fetchContacts();
	}

	function prevPage() {
		page = Math.max(1, page - 1);
		void fetchContacts();
	}

	$effect(() => {
		if (open) {
			page = 1;
			search = '';
			void fetchContacts();
		}
	});

	const displayName = (contact: CreateClientEmergencyContactResponse) =>
		[contact.first_name, contact.last_name].filter(Boolean).join(' ') || m.unknown();
</script>

<Modal
	bind:open
	title={m.key_contacts()}
	description={`${totalCount} ${m.contacts().toLowerCase()}`}
	class="max-w-2xl"
>
	<div class="space-y-4">
		<Input
			type="search"
			bind:value={search}
			oninput={scheduleSearch}
			placeholder={m.search_placeholder_short()}
			aria-label={m.search_placeholder_short()}
		/>

		{#if loading}
			<div class="divide-y divide-border rounded-control border border-border">
				{#each [0, 1, 2] as i (i)}
					<div class="flex animate-pulse items-center gap-3 px-4 py-3">
						<div class="h-8 w-8 rounded-full bg-border/70"></div>
						<div class="space-y-2">
							<div class="h-3.5 w-32 rounded bg-border/70"></div>
							<div class="h-3 w-24 rounded bg-border/70"></div>
						</div>
					</div>
				{/each}
			</div>
		{:else if error}
			<div
				class="rounded-control border border-error/30 bg-error/10 px-4 py-3 text-sm text-error-strong"
				role="alert"
			>
				{error}
			</div>
		{:else if contacts.length === 0}
			<div
				class="flex flex-col items-center justify-center rounded-control border border-dashed border-border px-6 py-8 text-center"
			>
				<Users class="mb-2 h-5 w-5 text-text-subtle" aria-hidden="true" />
				<p class="text-sm text-text-muted">{m.no_results()}</p>
			</div>
		{:else}
			<ul class="divide-y divide-border rounded-control border border-border">
				{#each contacts as contact (contact.id)}
					<li class="flex items-start gap-3 px-4 py-3">
						<div
							class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-semibold text-brand"
							aria-hidden="true"
						>
							{contact.first_name?.[0] ?? ''}{contact.last_name?.[0] ?? ''}
						</div>
						<div class="min-w-0 flex-1">
							<div class="flex flex-wrap items-center gap-2">
								<p class="text-sm font-semibold text-text">{displayName(contact)}</p>
								{#if contact.is_verified}
									<Badge tone="success" dot>{m.verified()}</Badge>
								{/if}
							</div>
							{#if contact.relationship}
								<p class="text-xs text-text-muted">{contact.relationship}</p>
							{/if}
							<div class="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
								{#if contact.phone_number}
									<!-- eslint-disable svelte/no-navigation-without-resolve -->
									<a
										href="tel:{contact.phone_number}"
										class="flex items-center gap-1.5 text-text hover:text-brand"
									>
										<Phone class="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
										{contact.phone_number}
									</a>
									<!-- eslint-enable svelte/no-navigation-without-resolve -->
								{:else}
									<span class="flex items-center gap-1.5 text-text-muted">
										<Phone class="h-3.5 w-3.5" aria-hidden="true" />
										{m.no_phone()}
									</span>
								{/if}
								{#if contact.email}
									<!-- eslint-disable svelte/no-navigation-without-resolve -->
									<a
										href="mailto:{contact.email}"
										title={contact.email}
										class="flex min-w-0 items-center gap-1.5 text-text hover:text-brand"
									>
										<Mail class="h-3.5 w-3.5 shrink-0 text-text-muted" aria-hidden="true" />
										<span class="truncate">{contact.email}</span>
									</a>
									<!-- eslint-enable svelte/no-navigation-without-resolve -->
								{:else}
									<span class="flex items-center gap-1.5 text-text-muted">
										<Mail class="h-3.5 w-3.5" aria-hidden="true" />
										{m.no_email()}
									</span>
								{/if}
								{#if contact.address}
									<span class="flex items-center gap-1.5 text-text">
										<MapPin class="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
										{contact.address}
									</span>
								{/if}
							</div>
						</div>
					</li>
				{/each}
			</ul>

			{#if totalCount > pageSize}
				<div class="flex items-center justify-between gap-3">
					<p class="text-xs text-text-muted tabular-nums">
						{m.items_range_of({
							from: Math.min((page - 1) * pageSize + 1, totalCount),
							to: Math.min(page * pageSize, totalCount),
							count: totalCount
						})}
					</p>
					<div class="flex gap-2">
						<Button variant="secondary" size="sm" onclick={prevPage} disabled={page <= 1}>
							{m.previous()}
						</Button>
						<Button variant="secondary" size="sm" onclick={nextPage} disabled={!hasMore}>
							{m.next()}
						</Button>
					</div>
				</div>
			{/if}
		{/if}
	</div>
</Modal>
