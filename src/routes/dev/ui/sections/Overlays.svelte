<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Sheet from '$lib/components/ui/Sheet.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	let basicOpen = $state(false);
	let formOpen = $state(false);
	let loadingOpen = $state(false);
	let lockedOpen = $state(false);
	let sheetOpen = $state(false);
	let wideSheetOpen = $state(false);

	const options = [
		{ label: 'Residential care', value: 'res' },
		{ label: 'Ambulatory care', value: 'amb' }
	];
</script>

<Section
	id="overlays"
	title="Modal & sheet"
	files="ui/Modal.svelte, ui/Sheet.svelte"
	description="Check: Escape closes, clicking outside closes (unless locked), focus moves into the dialog and returns to the button after closing, the page behind does not scroll, a Select inside opens on top."
>
	<Specimen label="Modal">
		<div class="flex flex-wrap gap-3">
			<Button onclick={() => (basicOpen = true)}>Basic</Button>
			<Button variant="secondary" onclick={() => (formOpen = true)}>With form + select</Button>
			<Button variant="ghost" onclick={() => (loadingOpen = true)}>Loading</Button>
			<Button variant="destructive" onclick={() => (lockedOpen = true)}>Not dismissible</Button>
		</div>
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

<Modal bind:open={formOpen} title="New contract" size="lg">
	<div class="space-y-4">
		<Input label="Client" placeholder="Search client" />
		<Select label="Care type" {options} placeholder="Choose care type" />
	</div>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (formOpen = false)}>Cancel</Button>
		<Button onclick={() => (formOpen = false)}>Save</Button>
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
	</div>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (sheetOpen = false)}>Cancel</Button>
		<Button onclick={() => (sheetOpen = false)}>Assign</Button>
	{/snippet}
</Sheet>

<Sheet bind:open={wideSheetOpen} title="Invoice payment" size="xl">
	<p class="text-sm text-text-muted">Wide sheet content.</p>
</Sheet>
