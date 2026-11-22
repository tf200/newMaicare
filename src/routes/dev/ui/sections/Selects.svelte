<script lang="ts">
	import Select from '$lib/components/ui/Select.svelte';
	import SearchSelect from '$lib/components/ui/SearchSelect.svelte';
	import MultiSelect from '$lib/components/ui/MultiSelect.svelte';
	import MultiSearchSelect from '$lib/components/ui/MultiSearchSelect.svelte';
	import YearSelector from '$lib/components/ui/YearSelector.svelte';
	import FilterDropdown, { type FilterGroup } from '$lib/components/ui/FilterDropdown.svelte';
	import FilterPills from '$lib/components/ui/FilterPills.svelte';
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
		{ id: 'all', label: 'All' },
		{ id: 'pending', label: 'Pending', color: 'warning' as const },
		{ id: 'approved', label: 'Approved', color: 'success' as const },
		{ id: 'rejected', label: 'Rejected', color: 'error' as const }
	];
	let activePill = $state('all');
</script>

<Section
	id="selects"
	title="Selects & filters"
	files="ui/Select, SearchSelect, MultiSelect, MultiSearchSelect, YearSelector, FilterDropdown, FilterPills"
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

	<Specimen label="SearchSelect (async)">
		<div class="space-y-3">
			<SearchSelect
				label="Coordinator"
				placeholder="Search employees"
				loadOptions={searchPeople}
				bind:value={person}
			/>
			<SearchSelect label="Failing search" loadOptions={failingSearch} />
		</div>
	</Specimen>

	<Specimen label="MultiSelect / MultiSearchSelect">
		<div class="space-y-3">
			<MultiSelect label="Locations" options={locations} bind:value={tags} />
			<MultiSearchSelect label="Team" loadOptions={searchPeople} bind:value={team} />
		</div>
	</Specimen>

	<Specimen label="YearSelector">
		<YearSelector label="Year" bind:value={year} />
	</Specimen>

	<Specimen label="FilterDropdown / FilterPills">
		<div class="flex flex-col items-start gap-4">
			<FilterDropdown
				{filters}
				groups={filterGroups}
				onUpdate={(next) => (filters = next)}
				onClear={() => (filters = {})}
			/>
			<FilterPills {pills} bind:activeId={activePill} label="Status:" />
		</div>
	</Specimen>
</Section>
