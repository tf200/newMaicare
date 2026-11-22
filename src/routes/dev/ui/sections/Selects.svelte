<script lang="ts">
	import Select from '$lib/components/ui/Select.svelte';
	import Combobox from '$lib/components/ui/Combobox.svelte';
	import MultiSelect from '$lib/components/ui/MultiSelect.svelte';
	import MultiCombobox from '$lib/components/ui/MultiCombobox.svelte';
	import YearSelect from '$lib/components/ui/YearSelect.svelte';
	import FilterMenu, { type FilterGroup } from '$lib/components/ui/FilterMenu.svelte';
	import SegmentedControl from '$lib/components/ui/SegmentedControl.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	type Option = { label: string; value: string };

	const locations: Option[] = [
		{ label: 'Amsterdam Centrum', value: 'ams' },
		{ label: 'Rotterdam Noord', value: 'rtm' },
		{ label: 'Utrecht Oost', value: 'utr' },
		{ label: 'Den Haag', value: 'dhg' },
		{ label: 'Eindhoven', value: 'ehv' },
		{ label: 'Haarlem', value: 'hlm' }
	];

	const people: Option[] = [
		'Aisha El Amrani',
		'Bram van Dijk',
		'Daan de Vries',
		'Emma Jansen',
		'Fatima Bakker',
		'Lucas Visser',
		'Noah Mulder',
		'Sophie de Boer'
	].map((label, i) => ({ label, value: String(i + 1) }));

	// Fake async search with a short delay, so loading states are visible.
	const searchPeople = async (query: string): Promise<Option[]> => {
		await new Promise((r) => setTimeout(r, 400));
		const q = query.trim().toLowerCase();
		return q ? people.filter((p) => p.label.toLowerCase().includes(q)) : people;
	};
	const failingSearch = async (): Promise<Option[]> => {
		await new Promise((r) => setTimeout(r, 400));
		throw new Error('Network error');
	};

	// 40 options, to check scrolling and type-ahead in a long list.
	const manyLocations: Option[] = Array.from({ length: 40 }, (_, i) => ({
		label: `Location ${String(i + 1).padStart(2, '0')}`,
		value: `loc-${i + 1}`
	}));
	const searchMany = async (query: string): Promise<Option[]> => {
		await new Promise((r) => setTimeout(r, 300));
		const q = query.trim().toLowerCase();
		return q ? manyLocations.filter((o) => o.label.toLowerCase().includes(q)) : manyLocations;
	};

	let longValue = $state<string | undefined>();
	// Value set before any options load: the label comes from displayValue.
	let presetPerson = $state<string | undefined>('5');
	let presetPersonLabel = $state<string | undefined>('Emma Jansen');
	let manyPick = $state<string | undefined>();
	// MultiCombobox with values set before options load (labels are looked up once).
	let presetTeam = $state<string[]>(['2', '4']);
	let modalOpen = $state(false);
	let modalLocation = $state<string | undefined>();
	let modalPerson = $state<string | undefined>();
	let modalTeam = $state<string[]>([]);
	let location = $state<string | undefined>('ams');
	let emptyLocation = $state<string | undefined>();
	let person = $state<string | undefined>();
	let tags = $state<string[]>(['ams', 'utr']);
	let team = $state<string[]>([]);
	let year = $state('');

	const filterGroups: FilterGroup[] = [
		{
			label: 'Status',
			items: [
				{ key: 'active', label: 'Active' },
				{ key: 'archived', label: 'Archived' }
			]
		},
		{ label: 'Period', items: [{ key: 'from', label: 'From', type: 'date' }] }
	];
	let filters = $state<Record<string, boolean | string | number | undefined>>({ active: true });

	const pills = [
		{ id: '', label: 'All' },
		{ id: 'pending', label: 'Pending', color: 'warning' as const },
		{ id: 'approved', label: 'Approved', color: 'success' as const },
		{ id: 'rejected', label: 'Rejected', color: 'error' as const }
	];
	let activePill = $state('');
</script>

<Section
	id="selects"
	title="Selects & filters"
	files="ui/Select, Combobox, MultiSelect, MultiCombobox, YearSelect, FilterMenu, SegmentedControl"
	description="Check keyboard use too: Tab to the field, open with Enter/Space/Arrow, move with arrows, pick with Enter, close with Escape."
>
	<Specimen label="Select">
		<div class="space-y-3">
			<Select label="Location" options={locations} bind:value={location} />
			<Select
				label="Empty with placeholder"
				options={locations}
				bind:value={emptyLocation}
				placeholder="Choose a location"
			/>
		</div>
	</Specimen>

	<Specimen label="Select: error / disabled / small">
		<div class="space-y-3">
			<Select label="With error" options={locations} error="Location is required" />
			<Select label="Disabled" options={locations} value="rtm" disabled />
			<Select label="Small" size="sm" options={locations} value="utr" />
		</div>
	</Specimen>

	<Specimen label="Combobox (async)">
		<div class="space-y-3">
			<Combobox
				label="Coordinator"
				placeholder="Search employees"
				loadOptions={searchPeople}
				bind:value={person}
			/>
			<Combobox label="Failing search" loadOptions={failingSearch} />
			<Combobox
				label="Preset value (label from displayValue)"
				loadOptions={searchPeople}
				bind:value={presetPerson}
				bind:displayValue={presetPersonLabel}
			/>
			<Combobox
				label="Small, rich items"
				size="sm"
				loadOptions={searchPeople}
				bind:value={manyPick}
			>
				{#snippet item(option: Option)}
					<span class="block truncate font-medium">{option.label}</span>
					<span class="block text-xs text-text-muted">ID {option.value}</span>
				{/snippet}
			</Combobox>
			<p class="text-xs text-text-muted">
				Coordinator: {person ?? '—'} · preset: {presetPerson ?? '—'} ({presetPersonLabel ?? '—'})
			</p>
		</div>
	</Specimen>

	<Specimen label="Long lists (40 options)">
		<div class="space-y-3">
			<Select label="Select, 40 options" options={manyLocations} bind:value={longValue} />
			<Combobox label="Combobox, 40 options" loadOptions={searchMany} />
		</div>
	</Specimen>

	<Specimen label="Inside a Modal">
		<Button onclick={() => (modalOpen = true)}>Open modal with selects</Button>
	</Specimen>

	<Specimen label="MultiSelect / MultiCombobox">
		<div class="space-y-3">
			<MultiSelect label="Locations" options={locations} bind:value={tags} />
			<MultiCombobox label="Team" loadOptions={searchPeople} bind:value={team} />
			<MultiCombobox label="Preset team" loadOptions={searchPeople} bind:value={presetTeam} />
			<p class="text-xs text-text-muted">
				Locations: {tags.join(', ') || '—'} · team: {team.join(', ') || '—'}
			</p>
		</div>
	</Specimen>

	<Specimen label="YearSelect">
		<div class="space-y-2">
			<YearSelect label="Year" bind:value={year} />
			<p class="text-xs text-text-muted">Year: {year || '—'}</p>
		</div>
	</Specimen>

	<Specimen label="FilterMenu / SegmentedControl">
		<div class="flex flex-col items-start gap-4">
			<FilterMenu
				{filters}
				groups={filterGroups}
				onUpdate={(next) => (filters = next)}
				onClear={() => (filters = {})}
			/>
			<SegmentedControl {pills} bind:activeId={activePill} label="Status:" />
			<p class="text-xs text-text-muted">
				Active pill: {activePill || '(all)'} · filters: {JSON.stringify(filters)}
			</p>
		</div>
	</Specimen>
</Section>

<Modal bind:open={modalOpen} title="Selects in a modal">
	<div class="space-y-4">
		<Select label="Location" options={manyLocations} bind:value={modalLocation} />
		<Combobox label="Coordinator" loadOptions={searchPeople} bind:value={modalPerson} />
		<MultiCombobox label="Team" loadOptions={searchPeople} bind:value={modalTeam} />
	</div>
</Modal>
