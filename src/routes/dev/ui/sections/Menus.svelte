<script lang="ts">
	import { Info, LogOut, MoreHorizontal, Pencil, Settings, Trash2 } from 'lucide-svelte';
	import Dropdown from '$lib/components/ui/Dropdown.svelte';
	import DropdownItem from '$lib/components/ui/DropdownItem.svelte';
	import Tooltip from '$lib/components/ui/Tooltip.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	const positions = ['top', 'right', 'bottom', 'left'] as const;
	let lastAction = $state('none');
</script>

<Section
	id="menus"
	title="Dropdown & tooltip"
	files="ui/Dropdown.svelte, ui/DropdownItem.svelte, ui/Tooltip.svelte"
	description="Check: menu opens with Enter/Space, arrows move between items, Escape closes and returns focus. Tooltips show on hover and on keyboard focus."
>
	<Specimen label="Dropdown">
		<div class="flex flex-wrap items-center gap-6">
			<Dropdown>
				{#snippet trigger()}
					<span
						class="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-medium text-text"
					>
						<MoreHorizontal class="h-4 w-4" /> Actions (left)
					</span>
				{/snippet}
				{#snippet content()}
					<DropdownItem label="Edit" icon={Pencil} onclick={() => (lastAction = 'edit')} />
					<DropdownItem
						label="Settings"
						icon={Settings}
						onclick={() => (lastAction = 'settings')}
					/>
					<DropdownItem
						label="Delete"
						icon={Trash2}
						variant="destructive"
						onclick={() => (lastAction = 'delete')}
					/>
				{/snippet}
			</Dropdown>

			<Dropdown align="right" width="w-64">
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
					<DropdownItem label="Log out" icon={LogOut} onclick={() => (lastAction = 'logout')} />
				{/snippet}
			</Dropdown>
		</div>
		<p class="mt-3 text-xs text-text-muted">Last action: {lastAction}</p>
	</Specimen>

	<Specimen label="Tooltip positions">
		<div class="flex flex-wrap items-center gap-4 py-6">
			{#each positions as position (position)}
				<Tooltip content="Tooltip on the {position}" {position}>
					<button
						type="button"
						class="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm text-text"
					>
						<Info class="h-4 w-4" />
						{position}
					</button>
				</Tooltip>
			{/each}
			<Tooltip content="Never shown" disabled>
				<button type="button" class="rounded-xl border border-border px-3 py-2 text-sm text-text">
					disabled
				</button>
			</Tooltip>
		</div>
	</Specimen>
</Section>
