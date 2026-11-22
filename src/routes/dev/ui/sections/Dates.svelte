<script lang="ts">
	import DatePicker from '$lib/components/ui/DatePicker.svelte';
	import DateTimePicker from '$lib/components/ui/DateTimePicker.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	let date = $state('2026-11-22');
	let emptyDate = $state<string | undefined>();
	let start = $state('2026-11-22T09:30');
</script>

<Section id="dates" title="Date pickers" files="ui/DatePicker.svelte, ui/DateTimePicker.svelte">
	<Specimen label="DatePicker">
		<div class="space-y-3">
			<DatePicker label="Start date" bind:value={date} />
			<DatePicker label="Empty" bind:value={emptyDate} />
			<DatePicker label="Min date = today" minDate="2026-11-22" />
		</div>
	</Specimen>

	<Specimen label="DatePicker: error / small">
		<div class="space-y-3">
			<DatePicker label="With error" error="Date is required" />
			<DatePicker label="Small" size="sm" value="2026-01-15" />
		</div>
	</Specimen>

	<Specimen label="DateTimePicker" wide>
		<div class="grid gap-3 md:grid-cols-2">
			<DateTimePicker label="Appointment start" bind:value={start} />
			<DateTimePicker label="With error" error="End must be after start" />
		</div>
	</Specimen>
</Section>
