<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Sheet from '$lib/components/ui/Sheet.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import Combobox from '$lib/components/ui/Combobox.svelte';
	import DatePicker from '$lib/components/ui/DatePicker.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	let basicOpen = $state(false);
	let formOpen = $state(false);
	let loadingOpen = $state(false);
	let lockedOpen = $state(false);
	let sheetOpen = $state(false);
	let wideSheetOpen = $state(false);
	let nestedOuterOpen = $state(false);
	let nestedInnerOpen = $state(false);
	let guardedOpen = $state(false);
	let guardedDirty = $state(true);
	let closeCount = $state(0);
	let careType = $state('');
	let coordinator = $state('');
	let startDate = $state('');

	const people = ['Yara Smit', 'Daan de Vries', 'Noor Bakker', 'Sem Jansen', 'Lotte Visser'];
	async function searchPeople(query: string) {
		await new Promise((resolve) => setTimeout(resolve, 200));
		return people
			.filter((name) => name.toLowerCase().includes(query.toLowerCase()))
			.map((name) => ({ label: name, value: name }));
	}

	const options = [
		{ label: 'Residential care', value: 'res' },
		{ label: 'Ambulatory care', value: 'amb' }
	];
</script>

<Section
	id="overlays"
	title="Modal & sheet"
	files="ui/Modal.svelte, ui/Sheet.svelte"
	description="Check: Escape closes, clicking the backdrop closes (unless locked), focus moves into the dialog and returns to the button after closing, the page behind does not scroll, Select/Combobox/DatePicker inside open on top and clicking or typing in them keeps the dialog open; Escape closes the open panel first, then the dialog."
>
	<Specimen label="Modal">
		<div class="flex flex-wrap gap-3">
			<Button onclick={() => (basicOpen = true)}>Basic</Button>
			<Button variant="secondary" onclick={() => (formOpen = true)}>With form + select</Button>
			<Button variant="ghost" onclick={() => (loadingOpen = true)}>Loading</Button>
			<Button variant="destructive" onclick={() => (lockedOpen = true)}>Not dismissible</Button>
			<Button variant="secondary" onclick={() => (nestedOuterOpen = true)}>Nested</Button>
			<Button variant="secondary" onclick={() => (guardedOpen = true)}>onRequestClose guard</Button>
		</div>
		<p class="mt-2 text-xs text-text-muted">onClose called {closeCount} times.</p>
	</Specimen>

	<Specimen label="Sheet">
		<div class="flex flex-wrap gap-3">
			<Button onclick={() => (sheetOpen = true)}>Open sheet (md)</Button>
			<Button variant="secondary" onclick={() => (wideSheetOpen = true)}>Open sheet (xl)</Button>
		</div>
	</Specimen>
</Section>

<Modal bind:open={basicOpen} title="Delete appointment?" description="This cannot be undone.">
	<p class="text-sm text-text-muted">
		The appointment on 22 November with Yara Smit will be removed.
	</p>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (basicOpen = false)}>Cancel</Button>
		<Button variant="destructive" onclick={() => (basicOpen = false)}>Delete</Button>
	{/snippet}
</Modal>

<Modal
	bind:open={formOpen}
	title="New contract"
	size="lg"
	onClose={() => closeCount++}
	initialFocus={() => document.getElementById('overlays-client')}
>
	<div class="space-y-4">
		<Input id="overlays-client" label="Client" placeholder="Focused on open (initialFocus)" />
		<Select label="Care type" {options} placeholder="Choose care type" bind:value={careType} />
		<Combobox
			label="Coordinator"
			placeholder="Search employees"
			loadOptions={searchPeople}
			bind:value={coordinator}
		/>
		<DatePicker label="Start date" bind:value={startDate} />
	</div>
	{#snippet footer()}
		<!-- Callers usually wrap actions in a div; it takes the full row. -->
		<div class="flex items-center justify-between gap-3">
			<span class="text-xs text-text-muted">Wrapper with justify-between</span>
			<div class="flex gap-3">
				<Button variant="ghost" onclick={() => (formOpen = false)}>Cancel</Button>
				<Button onclick={() => (formOpen = false)}>Save</Button>
			</div>
		</div>
	{/snippet}
</Modal>

<Modal bind:open={nestedOuterOpen} title="Outer dialog" size="lg">
	<p class="text-sm text-text-muted">
		Open a second dialog on top. Escape closes only the top one.
	</p>
	{#snippet footer()}
		<Button variant="secondary" onclick={() => (nestedInnerOpen = true)}>Open inner</Button>
	{/snippet}
</Modal>

<Modal bind:open={nestedInnerOpen} title="Inner dialog" size="sm">
	<Select label="Care type" {options} placeholder="Choose care type" />
	{#snippet footer()}
		<Button onclick={() => (nestedInnerOpen = false)}>Done</Button>
	{/snippet}
</Modal>

<Modal
	bind:open={guardedOpen}
	title="Unsaved form"
	description="onRequestClose returns false while the box is checked."
	onRequestClose={() => !guardedDirty}
>
	<label class="flex items-center gap-2 text-sm text-text">
		<input type="checkbox" bind:checked={guardedDirty} />
		Has unsaved changes (blocks Escape, backdrop and X)
	</label>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (guardedOpen = false)}>Discard</Button>
	{/snippet}
</Modal>

<Modal bind:open={loadingOpen} title="Loading example" loading loadingLabel="Loading contract…"
></Modal>

<Modal
	bind:open={lockedOpen}
	title="Unsaved changes"
	description="Escape and outside clicks are disabled here."
	dismissible={false}
>
	{#snippet footer()}
		<Button onclick={() => (lockedOpen = false)}>Close</Button>
	{/snippet}
</Modal>

<Sheet bind:open={sheetOpen} title="Assign employees" description="Pick who works this shift.">
	<div class="space-y-4">
		<Input label="Search" placeholder="Name" />
		<Select label="Role" {options} />
		<Combobox label="Coordinator" loadOptions={searchPeople} />
		<DatePicker label="Shift date" />
	</div>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (sheetOpen = false)}>Cancel</Button>
		<Button onclick={() => (sheetOpen = false)}>Assign</Button>
	{/snippet}
</Sheet>

<Sheet bind:open={wideSheetOpen} title="Invoice payment" size="xl">
	<p class="text-sm text-text-muted">Wide sheet content.</p>
</Sheet>
