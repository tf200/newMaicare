<script lang="ts">
	import Input from '$lib/components/ui/Input.svelte';
	import Textarea from '$lib/components/ui/Textarea.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	let name = $state('Yara Smit');
	let notes = $state('');
</script>

<Section id="form-fields" title="Text fields" files="ui/Input.svelte, ui/Textarea.svelte">
	<Specimen label="Input: default, sizes">
		<div class="space-y-3">
			<Input label="Full name" bind:value={name} />
			<Input label="Small (sm)" size="sm" placeholder="Search…" />
			<Input label="Medium (md)" size="md" placeholder="name@company.com" />
		</div>
	</Specimen>

	<Specimen label="Input: error / disabled">
		<div class="space-y-3">
			<Input label="BSN" value="12345" error="BSN must be 9 digits" />
			<Input label="Disabled" value="Read only value" disabled />
		</div>
	</Specimen>

	<Specimen label="Textarea" wide>
		<div class="grid gap-3 md:grid-cols-2">
			<Textarea label="Notes" bind:value={notes} placeholder="Write a note…" />
			<Textarea label="With error" value="Too short" error="Write at least 20 characters" />
		</div>
	</Specimen>
</Section>
