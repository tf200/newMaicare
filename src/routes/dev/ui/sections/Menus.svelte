<script lang="ts">
	import { Info, LogOut, MoreHorizontal, Pencil, Settings, Trash2 } from 'lucide-svelte';
	import DropdownMenu from '$lib/components/ui/DropdownMenu.svelte';
	import DropdownMenuItem from '$lib/components/ui/DropdownMenuItem.svelte';
	import Tooltip from '$lib/components/ui/Tooltip.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	const positions = ['top', 'right', 'bottom', 'left'] as const;
	let lastAction = $state('none');
</script>

<Section
	id="menus"
	title="Dropdown menu & tooltip"
	files="ui/DropdownMenu.svelte, ui/DropdownMenuItem.svelte, ui/Tooltip.svelte"
	description="Check: menu opens with Enter/Space/ArrowDown, arrows move between items, typing a letter jumps to an item, Escape closes and returns focus. Tooltips show on hover and on keyboard focus, also around a disabled button."
>
	<Specimen label="Dropdown menu">
		<div class="flex flex-wrap items-center gap-6">
			<DropdownMenu align="left">
				{#snippet trigger()}
					<span
						class="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-medium text-text"
					>
						<MoreHorizontal class="h-4 w-4" /> Actions (left)
					</span>
				{/snippet}
				{#snippet content()}
					<DropdownMenuItem label="Edit" icon={Pencil} onclick={() => (lastAction = 'edit')} />
					<DropdownMenuItem
						label="Settings"
						icon={Settings}
						onclick={() => (lastAction = 'settings')}
					/>
					<DropdownMenuItem
						label="Delete"
						icon={Trash2}
						variant="destructive"
						onclick={() => (lastAction = 'delete')}
					/>
				{/snippet}
			</DropdownMenu>

			<DropdownMenu align="right" width="w-64">
				{#snippet trigger()}
					<span
						class="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-medium text-text"
					>
						Account (right)
					</span>
				{/snippet}
				{#snippet content()}
					<div class="mb-1 border-b border-border/50 px-3 py-2">
						<p class="text-xs font-bold text-text">Yara Smit</p>
						<p class="truncate text-[10px] text-text-muted">yara@example.com</p>
					</div>
					<DropdownMenuItem label="Log out" icon={LogOut} onclick={() => (lastAction = 'logout')} />
				{/snippet}
			</DropdownMenu>
		</div>
		<p class="mt-3 text-xs text-text-muted">Last action: {lastAction}</p>
	</Specimen>

	<Specimen label="Tooltip positions">
		<div class="flex flex-wrap items-center gap-4 py-6">
			{#each positions as position (position)}
				<Tooltip content="Tooltip on the {position}" {position} class="inline-block">
					<button
						type="button"
						class="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm text-text"
					>
						<Info class="h-4 w-4" />
						{position}
					</button>
				</Tooltip>
			{/each}
			<Tooltip content="You cannot delete a signed intake" class="inline-block">
				<button
					type="button"
					disabled
					class="rounded-xl border border-border px-3 py-2 text-sm text-text-subtle disabled:cursor-not-allowed"
				>
					on disabled button
				</button>
			</Tooltip>
			<Tooltip content="Never shown" disabled class="inline-block">
				<button type="button" class="rounded-xl border border-border px-3 py-2 text-sm text-text">
					disabled
				</button>
			</Tooltip>
		</div>
	</Specimen>
</Section>
