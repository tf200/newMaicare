<script lang="ts">
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import Switch from '$lib/components/ui/Switch.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	let agreed = $state(true);
	let notify = $state(false);
	let enabled = $state(true);
	let disabledOn = $state(true);
</script>

<Section id="choices" title="Checkbox & switch" files="ui/Checkbox.svelte, ui/Switch.svelte">
	<Specimen label="Checkbox">
		<div class="space-y-3">
			<Checkbox label="Client agreed to treatment plan" bind:checked={agreed} />
			<Checkbox label="Send email notification" bind:checked={notify} />
			<Checkbox label="Disabled" disabled />
			<Checkbox label="With error" error="This field is required" />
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
		</div>
	</Specimen>
</Section>
