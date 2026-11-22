<script lang="ts">
	import { AlertTriangle } from 'lucide-svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { m } from '$lib/paraglide/messages';

	type Props = {
		title?: string;
		message: string;
		actionLabel?: string;
		onRetry?: () => void;
	};

	let { title = m.unable_load_data(), message, actionLabel = m.retry(), onRetry }: Props = $props();
</script>

<!-- One banner per page, under the page header. -->
<div class="rounded-control border border-error/25 bg-error/5 px-4 py-2.5 text-sm" role="alert">
	<div class="flex flex-wrap items-center gap-x-3 gap-y-2">
		<AlertTriangle class="h-4 w-4 shrink-0 text-error" aria-hidden="true" />
		<p class="min-w-[200px] flex-1">
			<span class="font-semibold text-error-strong">{title}</span>
			<span class="text-text-muted">{message}</span>
		</p>
		{#if onRetry}
			<Button variant="secondary" size="sm" onclick={onRetry}>
				{actionLabel}
			</Button>
		{/if}
	</div>
</div>
