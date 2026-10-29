<script lang="ts">
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { History, SlidersHorizontal } from 'lucide-svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import type { VoiceAgentLayoutData } from './+layout';
	import type { VoiceAgentPageData } from './+page';
	import VoiceAgentWorkspace from './_components/VoiceAgentWorkspace.svelte';
	import type { VoiceAgentTab } from './types';

	let { data }: { data: VoiceAgentLayoutData & VoiceAgentPageData } = $props();
	const breadcrumbs = getBreadcrumbsState();

	const tabs: { id: VoiceAgentTab; label: string; icon: typeof History }[] = [
		{ id: 'settings', label: m.voice_agent_tab_settings(), icon: SlidersHorizontal },
		{ id: 'history', label: m.voice_agent_tab_history(), icon: History }
	];
	const activeTab = $derived(data.initial.tab);

	$effect(() => {
		breadcrumbs.items = [
			{ label: m.breadcrumb_home(), href: '/dashboard' },
			{ label: m.settings(), href: '/settings' },
			{ label: m.voice_agent_page_title() }
		];
		return () => {
			breadcrumbs.items = [];
		};
	});

	function navigate(tab: VoiceAgentTab, historyPage = 1) {
		const url = new URL(page.url);
		url.searchParams.set('tab', tab);
		if (tab === 'history' && historyPage > 1) url.searchParams.set('page', String(historyPage));
		else url.searchParams.delete('page');
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(`${resolve('/(app)/settings/voice-agent')}${url.search}`, {
			replaceState: true,
			keepFocus: true,
			noScroll: true
		});
	}

	function handleTabKeydown(event: KeyboardEvent, index: number) {
		if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
		event.preventDefault();
		const next =
			event.key === 'Home'
				? 0
				: event.key === 'End'
					? tabs.length - 1
					: (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
		navigate(tabs[next].id);
		requestAnimationFrame(() =>
			document.getElementById(`voice-agent-tab-${tabs[next].id}`)?.focus()
		);
	}
</script>

<svelte:head>
	<title>{m.voice_agent_page_title()}</title>
</svelte:head>

<div class="mx-auto max-w-7xl space-y-8 pb-20">
	<header>
		<h1 class="text-2xl font-bold tracking-tight text-text">{m.voice_agent_page_title()}</h1>
		<p class="mt-2 max-w-3xl text-sm text-text-muted">{m.voice_agent_page_description()}</p>
	</header>

	<nav class="overflow-x-auto border-b border-border" aria-label={m.voice_agent_page_title()}>
		<div class="flex min-w-max gap-1" role="tablist">
			{#each tabs as tab, index (tab.id)}
				<button
					id={`voice-agent-tab-${tab.id}`}
					type="button"
					role="tab"
					aria-selected={activeTab === tab.id}
					aria-controls="voice-agent-panel"
					tabindex={activeTab === tab.id ? 0 : -1}
					onclick={() => navigate(tab.id)}
					onkeydown={(event) => handleTabKeydown(event, index)}
					class="relative flex items-center gap-2 rounded-t-xl px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:px-6 {activeTab ===
					tab.id
						? 'text-brand'
						: 'text-text-muted hover:bg-surface hover:text-text'}"
				>
					<tab.icon class="h-4 w-4" aria-hidden="true" />
					{tab.label}
					{#if activeTab === tab.id}
						<span class="absolute inset-x-0 bottom-0 h-0.5 bg-brand" aria-hidden="true"></span>
					{/if}
				</button>
			{/each}
		</div>
	</nav>

	<div
		id="voice-agent-panel"
		role="tabpanel"
		aria-labelledby={`voice-agent-tab-${activeTab}`}
		class="min-h-96"
	>
		{#await data.configData}
			<div class="space-y-6" aria-label={m.loading()}>
				<div class="h-20 animate-pulse rounded-3xl border border-border bg-surface"></div>
				<div class="h-72 animate-pulse rounded-3xl border border-border bg-surface"></div>
				<div class="h-72 animate-pulse rounded-3xl border border-border bg-surface"></div>
			</div>
		{:then result}
			{#if result.config}
				<VoiceAgentWorkspace
					config={result.config}
					tab={activeTab}
					historyPage={data.initial.page}
					versionsData={data.versionsData}
					onSelectTab={(tab) => navigate(tab)}
					onHistoryPageChange={(nextPage) => navigate('history', nextPage)}
				/>
			{:else}
				<InlineErrorBanner
					message={result.loadError ?? ''}
					onRetry={() => void invalidate('app:voice-agent:config')}
				/>
			{/if}
		{/await}
	</div>
</div>
