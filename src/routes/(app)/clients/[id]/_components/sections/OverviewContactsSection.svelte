<script lang="ts">
	import { Mail, Phone, Plus } from 'lucide-svelte';
	import { invalidate } from '$app/navigation';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import CreateEmergencyContactModal from '$lib/components/forms/CreateEmergencyContactModal.svelte';
	import EmergencyContactsListModal from '$lib/components/modals/EmergencyContactsListModal.svelte';
	import { m } from '$lib/paraglide/messages';
	import type { ClientOverviewContact } from '../../overview.shared';

	interface Props {
		clientId: string;
		contacts: ClientOverviewContact[];
	}

	let { clientId, contacts }: Props = $props();
	let showCreateModal = $state(false);
	let showListModal = $state(false);

	const visibleContacts = $derived(contacts.slice(0, 2));
</script>

<Card title={m.key_contacts()} count={contacts.length} padding="none">
	{#snippet actions()}
		{#if contacts.length > visibleContacts.length}
			<Button
				variant="ghost"
				size="sm"
				class="h-7! text-brand!"
				onclick={() => (showListModal = true)}
			>
				{m.view_all()}
			</Button>
		{/if}
		<Button variant="ghost" size="sm" class="h-7!" onclick={() => (showCreateModal = true)}>
			<Plus class="h-4 w-4" aria-hidden="true" />
			{m.add()}
		</Button>
	{/snippet}

	{#if contacts.length === 0}
		<div class="px-5 py-6 text-center">
			<p class="text-sm font-medium text-text">{m.no_key_contacts_title()}</p>
			<p class="mt-0.5 text-sm text-text-muted">{m.no_key_contacts_description()}</p>
		</div>
	{:else}
		<ul class="divide-y divide-border/60">
			{#each visibleContacts as contact (contact.id)}
				<li class="space-y-1 px-5 py-3">
					<div class="flex items-center justify-between gap-2">
						<p class="truncate text-sm font-medium text-text">{contact.name}</p>
						{#if contact.primary}<Badge tone="brand">{m.primary()}</Badge>{/if}
					</div>
					<p class="text-xs text-text-muted">{contact.relation}</p>
					{#if contact.phone}
						<a
							href="tel:{contact.phone}"
							class="flex items-center gap-2 text-sm text-text-muted hover:text-brand hover:underline"
						>
							<Phone class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							{contact.phone}
						</a>
					{/if}
					{#if contact.email}
						<a
							href="mailto:{contact.email}"
							title={contact.email}
							class="flex items-center gap-2 text-sm text-text-muted hover:text-brand hover:underline"
						>
							<Mail class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							<span class="truncate">{contact.email}</span>
						</a>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</Card>

<CreateEmergencyContactModal
	bind:open={showCreateModal}
	{clientId}
	onCreated={() => invalidate(`app:client:${clientId}:detail`)}
/>
<EmergencyContactsListModal bind:open={showListModal} {clientId} />
