<script lang="ts">
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import Switch from '$lib/components/ui/Switch.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	let agreed = $state(true);
	let notify = $state(false);
	let enabled = $state(true);
	let disabledOn = $state(true);

	// Select-all parent with an indeterminate state.
	let risks = $state([
		{ label: 'Aggressive behavior', checked: true },
		{ label: 'Flight behavior', checked: false },
		{ label: 'Substance abuse', checked: false }
	]);
	const allChecked = $derived(risks.every((r) => r.checked));
	const someChecked = $derived(risks.some((r) => r.checked) && !allChecked);
	function setAll(value: boolean) {
		for (const r of risks) r.checked = value;
	}

	let modalOpen = $state(false);
	let modalCheck = $state(false);
	let modalSwitch = $state(true);
</script>

<Section id="choices" title="Checkbox & switch" files="ui/Checkbox.svelte, ui/Switch.svelte">
	<Specimen label="Checkbox">
		<div class="space-y-3">
			<Checkbox label="Client agreed to treatment plan" bind:checked={agreed} />
			<Checkbox label="Send email notification" bind:checked={notify} />
			<Checkbox label="Disabled" disabled />
			<Checkbox label="Disabled (checked)" disabled checked />
			<Checkbox label="With error" error="This field is required" />
		</div>
	</Specimen>

	<Specimen label="Checkbox (indeterminate select-all)">
		<div class="space-y-3">
			<Checkbox
				label="All risk factors"
				checked={allChecked}
				indeterminate={someChecked}
				onCheckedChange={setAll}
			/>
			<div class="ml-9 space-y-3">
				{#each risks as risk (risk.label)}
					<Checkbox label={risk.label} bind:checked={risk.checked} />
				{/each}
			</div>
		</div>
	</Specimen>

	<Specimen label="Switch">
		<div class="space-y-4">
			<Switch
				label="Voice agent"
				description="Answer incoming calls automatically"
				bind:checked={enabled}
			/>
			<Switch label="Off" />
			<Switch label="Disabled (on)" disabled bind:checked={disabledOn} />
			<div class="flex items-center gap-3">
				<span class="text-sm text-text-muted">No visible label (ariaLabel):</span>
				<Switch ariaLabel="Recurring event" />
			</div>
		</div>
	</Specimen>

	<Specimen label="Inside a modal">
		<Button variant="secondary" onclick={() => (modalOpen = true)}>Open modal</Button>
	</Specimen>
</Section>

<Modal bind:open={modalOpen} title="Choices in a modal">
	<div class="space-y-4">
		<Checkbox label="Mark as critical medication" bind:checked={modalCheck} />
		<Switch label="Recurring" description="Repeat every week" bind:checked={modalSwitch} />
	</div>
</Modal>
