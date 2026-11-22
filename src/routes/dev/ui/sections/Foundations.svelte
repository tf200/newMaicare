<script lang="ts">
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	// Every color token from src/routes/layout.css. Swatches read the live CSS variable,
	// so they follow light/dark mode.
	const colorGroups = [
		{
			name: 'Surfaces & text',
			tokens: ['bg', 'surface', 'border', 'text', 'text-muted', 'text-subtle']
		},
		{
			name: 'Brand',
			tokens: ['brand', 'brand-strong', 'brand-hover', 'secondary', 'secondary-strong']
		},
		{
			name: 'Status',
			tokens: [
				'success',
				'success-strong',
				'error',
				'error-strong',
				'warning',
				'warning-strong',
				'info',
				'info-strong',
				'neutral',
				'neutral-strong'
			]
		}
	];

	const typeScale = [
		{ cls: 'text-3xl font-bold tracking-tight', label: 'text-3xl bold: page title' },
		{ cls: 'text-xl font-semibold tracking-tight', label: 'text-xl semibold: section title' },
		{ cls: 'text-base font-semibold', label: 'text-base semibold: card title' },
		{ cls: 'text-sm', label: 'text-sm regular: body' },
		{ cls: 'text-sm text-text-muted', label: 'text-sm muted: secondary text' },
		{ cls: 'text-xs text-text-muted', label: 'text-xs muted: helper / meta' },
		{
			cls: 'text-[10px] font-bold tracking-widest uppercase text-text-subtle',
			label: 'text-[10px] uppercase: used 147× today'
		}
	];

	const radii = [
		{ cls: 'rounded-lg', label: 'rounded-lg (8px)' },
		{ cls: 'rounded-xl', label: 'rounded-xl (12px) controls' },
		{ cls: 'rounded-2xl', label: 'rounded-2xl (16px)' },
		{ cls: 'rounded-3xl', label: 'rounded-3xl (24px) cards' }
	];
</script>

<Section
	id="foundations"
	title="Foundations"
	files="src/routes/layout.css"
	description="Color tokens, type, radius and shadow. Pages should only use these tokens, never raw Tailwind palette colors like zinc or indigo."
>
	{#each colorGroups as group (group.name)}
		<Specimen label={group.name} wide={group.name === 'Status'}>
			<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
				{#each group.tokens as token (token)}
					<div>
						<div
							class="h-12 rounded-lg ring-1 ring-border"
							style="background: var(--color-{token})"
						></div>
						<p class="mt-1.5 font-mono text-xs text-text-muted">{token}</p>
					</div>
				{/each}
			</div>
		</Specimen>
	{/each}

	<Specimen label="Type scale" wide>
		<div class="space-y-3">
			{#each typeScale as t (t.label)}
				<div class="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-6">
					<span class="w-72 shrink-0 font-mono text-xs text-text-subtle">{t.label}</span>
					<span class="text-text {t.cls}">Cliënt Yara Smit, intake 12 maart</span>
				</div>
			{/each}
		</div>
	</Specimen>

	<Specimen label="Radius">
		<div class="grid grid-cols-2 gap-3">
			{#each radii as r (r.label)}
				<div>
					<div class="h-14 border border-border bg-bg {r.cls}"></div>
					<p class="mt-1.5 font-mono text-xs text-text-muted">{r.label}</p>
				</div>
			{/each}
		</div>
	</Specimen>

	<Specimen label="Shadow">
		<div class="grid grid-cols-2 gap-4">
			<div>
				<div class="h-14 rounded-xl border border-border bg-surface shadow-sm"></div>
				<p class="mt-1.5 font-mono text-xs text-text-muted">shadow-sm</p>
			</div>
			<div>
				<div class="h-14 rounded-xl border border-border bg-surface shadow-card"></div>
				<p class="mt-1.5 font-mono text-xs text-text-muted">shadow-card</p>
			</div>
		</div>
	</Specimen>
</Section>
