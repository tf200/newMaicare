<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import DatePicker from '$lib/components/ui/DatePicker.svelte';
	import DateTimePicker from '$lib/components/ui/DateTimePicker.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	let date = $state('2026-11-22');
	let emptyDate = $state<string | undefined>();
	let ranged = $state('');
	let changes = $state<string[]>([]);
	let start = $state('2026-11-22T09:30');
	let emptyStart = $state<string | undefined>();
	let modalOpen = $state(false);
	let modalDate = $state('');
	let modalStart = $state('');
</script>

<Section
	id="dates"
	title="Date pickers"
	files="ui/DatePicker.svelte, ui/DateTimePicker.svelte, ui/_DatePickerCalendar.svelte"
	description="Check: type in the field (arrows step a segment, Backspace clears it), the calendar icon opens the calendar; in the grid arrows move, PageUp/PageDown change month, Enter selects, Escape closes and focus returns to the icon. Click the heading for month and year views. Weeks start on Monday."
>
	<Specimen label="DatePicker">
		<div class="space-y-3">
			<DatePicker label="Start date" bind:value={date} />
			<p class="text-xs text-text-muted">value: <code>{JSON.stringify(date)}</code></p>
			<DatePicker label="Empty" bind:value={emptyDate} />
			<p class="text-xs text-text-muted">value: <code>{JSON.stringify(emptyDate)}</code></p>
		</div>
	</Specimen>

	<Specimen label="DatePicker: min / max / onchange / required">
		<div class="space-y-3">
			<DatePicker
				label="Min 2026-11-10, max 2026-12-15"
				minDate="2026-11-10"
				maxDate="2026-12-15"
				bind:value={ranged}
				onchange={(v) => (changes = [...changes.slice(-2), v])}
			/>
			<p class="text-xs text-text-muted">
				onchange calls: <code>{JSON.stringify(changes)}</code>
			</p>
			<DatePicker label="Required (no clear button)" required value="2026-11-22" />
		</div>
	</Specimen>

	<Specimen label="DatePicker: error / small / narrow">
		<div class="space-y-3">
			<DatePicker label="With error" error="Date is required" />
			<DatePicker label="Small" size="sm" value="2026-01-15" />
			<div class="max-w-[200px]">
				<DatePicker label="Narrow (200px)" compact value="2026-03-01" />
			</div>
		</div>
	</Specimen>

	<Specimen label="Inside a Modal">
		<Button variant="secondary" onclick={() => (modalOpen = true)}>Open modal with pickers</Button>
	</Specimen>

	<Specimen label="DateTimePicker" wide>
		<div class="grid gap-3 md:grid-cols-2">
			<div class="space-y-2">
				<DateTimePicker label="Appointment start" bind:value={start} />
				<p class="text-xs text-text-muted">value: <code>{JSON.stringify(start)}</code></p>
			</div>
			<div class="space-y-2">
				<DateTimePicker label="Empty" bind:value={emptyStart} />
				<p class="text-xs text-text-muted">value: <code>{JSON.stringify(emptyStart)}</code></p>
			</div>
			<DateTimePicker label="With error" error="End must be after start" />
		</div>
	</Specimen>
</Section>

<Modal bind:open={modalOpen} title="Plan appointment" size="lg">
	<div class="space-y-4">
		<DatePicker label="Date" bind:value={modalDate} />
		<DateTimePicker label="Start" bind:value={modalStart} />
	</div>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (modalOpen = false)}>Close</Button>
	{/snippet}
</Modal>
