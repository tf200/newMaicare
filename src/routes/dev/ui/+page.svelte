<!--
	Component showcase. Local dev server only (see +page.ts); no login needed.
	Every shared UI component, in every state, on one page. Toggle dark mode at the top.

	Each section lives in its own file under ./sections, so parallel work on different
	components does not touch the same file. To add a component: add it to the matching
	section (or a new section file), and list the section below.
-->
<script lang="ts">
	import { Moon, Sun } from 'lucide-svelte';
	import { getThemeState } from '$lib/state/theme.svelte';
	import Foundations from './sections/Foundations.svelte';
	import Buttons from './sections/Buttons.svelte';
	import FormFields from './sections/FormFields.svelte';
	import Choices from './sections/Choices.svelte';
	import Selects from './sections/Selects.svelte';
	import Dates from './sections/Dates.svelte';
	import Overlays from './sections/Overlays.svelte';
	import Menus from './sections/Menus.svelte';
	import Feedback from './sections/Feedback.svelte';
	import Data from './sections/Data.svelte';
	import Layout from './sections/Layout.svelte';

	const theme = getThemeState();

	const nav = [
		{ id: 'foundations', label: 'Foundations' },
		{ id: 'layout', label: 'Page header, card & tabs' },
		{ id: 'buttons', label: 'Buttons' },
		{ id: 'form-fields', label: 'Text fields' },
		{ id: 'choices', label: 'Checkbox & switch' },
		{ id: 'selects', label: 'Selects' },
		{ id: 'dates', label: 'Dates' },
		{ id: 'overlays', label: 'Modal & sheet' },
		{ id: 'menus', label: 'Dropdown menu & tooltip' },
		{ id: 'feedback', label: 'Feedback' },
		{ id: 'data', label: 'Tables' }
	];
</script>

<svelte:head>
	<title>UI showcase | MaiCare</title>
</svelte:head>

<div class="min-h-screen bg-bg text-text">
	<header class="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
		<div class="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 lg:px-8">
			<div class="shrink-0">
				<p class="text-sm font-semibold">MaiCare UI showcase</p>
				<p class="text-xs text-text-muted">Dev only · every shared component, every state</p>
			</div>
			<nav class="flex min-w-0 flex-1 gap-1 overflow-x-auto" aria-label="Sections">
				{#each nav as item (item.id)}
					<a
						href="#{item.id}"
						class="rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-text-muted hover:bg-bg hover:text-text"
					>
						{item.label}
					</a>
				{/each}
			</nav>
			<button
				type="button"
				onclick={theme.toggle}
				class="inline-flex shrink-0 items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-text hover:bg-bg"
				data-testid="theme-toggle"
			>
				{#if theme.isDark}
					<Sun class="h-4 w-4" /> Light
				{:else}
					<Moon class="h-4 w-4" /> Dark
				{/if}
			</button>
		</div>
	</header>

	<main class="mx-auto max-w-6xl space-y-10 px-4 py-8 lg:px-8">
		<Foundations />
		<Layout />
		<Buttons />
		<FormFields />
		<Choices />
		<Selects />
		<Dates />
		<Overlays />
		<Menus />
		<Feedback />
		<Data />
	</main>
</div>
