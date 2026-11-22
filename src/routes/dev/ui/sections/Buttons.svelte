<script lang="ts">
	import { Plus, Trash2 } from 'lucide-svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	const variants = ['primary', 'secondary', 'ghost', 'destructive'] as const;
</script>

<Section id="buttons" title="Buttons" files="ui/Button.svelte">
	<Specimen label="Variants" wide>
		<div class="flex flex-wrap gap-3">
			{#each variants as variant (variant)}
				<Button {variant}>{variant}</Button>
			{/each}
		</div>
	</Specimen>

	<Specimen label="With icon">
		<div class="flex flex-wrap gap-3">
			<Button><Plus class="h-4 w-4" /> New client</Button>
			<Button variant="destructive"><Trash2 class="h-4 w-4" /> Delete</Button>
		</div>
	</Specimen>

	<Specimen label="Loading / disabled">
		<div class="flex flex-wrap gap-3">
			<Button isLoading>Saving</Button>
			<Button disabled>Disabled</Button>
			<Button variant="ghost" disabled>Ghost disabled</Button>
		</div>
	</Specimen>
</Section>
