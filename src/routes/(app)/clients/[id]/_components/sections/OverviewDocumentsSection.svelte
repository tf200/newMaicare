<!-- Required documents: how many are in, which are missing, and an upload button. -->
<script lang="ts">
	import { Check } from 'lucide-svelte';
	import { invalidate } from '$app/navigation';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import ClientFileUploadModal from '$lib/components/clients/ClientFileUploadModal.svelte';
	import { m } from '$lib/paraglide/messages';
	import type { ClientOverviewData } from '../../overview.shared';

	interface Props {
		documentsChecklist: ClientOverviewData['documentsChecklist'];
		clientId: string;
	}

	let { documentsChecklist, clientId }: Props = $props();
	let showUploadModal = $state(false);
	let showAll = $state(false);

	const uploaded = $derived(documentsChecklist.filter((doc) => doc.present).length);
	const total = $derived(documentsChecklist.length);
	const percent = $derived(total === 0 ? 0 : Math.round((uploaded / total) * 100));
</script>

<Card title={m.required_documents()} padding="none" class="scroll-mt-24">
	{#snippet actions()}
		<Button
			variant="ghost"
			size="sm"
			class="h-7! text-brand!"
			onclick={() => (showUploadModal = true)}
		>
			{m.upload()}
		</Button>
	{/snippet}

	<div id="required-documents" class="px-5 py-3">
		{#if total === 0}
			<p class="text-sm text-text-muted">{m.no_required_documents()}</p>
		{:else}
			<p class="text-sm text-text">{m.documents_uploaded_short({ uploaded, total })}</p>
			<div
				class="mt-2 h-1.5 overflow-hidden rounded-full bg-border/70"
				role="progressbar"
				aria-label={m.required_documents()}
				aria-valuemin="0"
				aria-valuemax={total}
				aria-valuenow={uploaded}
			>
				<div class="h-full rounded-full bg-success" style="width: {percent}%"></div>
			</div>
			{#if showAll}
				<ul class="mt-3 space-y-1.5">
					{#each documentsChecklist as doc (doc.id)}
						<li class="flex items-center gap-2 text-sm">
							{#if doc.present}
								<Check class="h-4 w-4 text-success-strong" aria-hidden="true" />
								<span class="text-text">{doc.label}</span>
								<span class="sr-only">{m.document_present()}</span>
							{:else}
								<span
									class="h-4 w-4 rounded-full border border-dashed border-text-subtle"
									aria-hidden="true"
								></span>
								<span class="text-text-muted">{doc.label}</span>
								<span class="sr-only">{m.document_missing()}</span>
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
			<button
				type="button"
				class="mt-2 rounded text-sm font-medium text-brand hover:underline focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
				aria-expanded={showAll}
				onclick={() => (showAll = !showAll)}
			>
				{showAll ? m.hide_list() : m.show_list({ count: total })}
			</button>
		{/if}
	</div>
</Card>

<ClientFileUploadModal
	bind:open={showUploadModal}
	{clientId}
	onUploaded={() => invalidate(`app:client:${clientId}:detail`)}
/>
