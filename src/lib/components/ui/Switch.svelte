<!--
	Switch: an on/off setting, with an optional label and description on the left.
	Built on bits-ui Switch (role="switch", aria-checked, Space/Enter to toggle, hidden native
	input when `name` is set). Clicking the label text toggles it via `for`.
-->
<script lang="ts">
	import { Switch } from 'bits-ui';
	import { m } from '$lib/paraglide/messages';

	interface Props {
		checked?: boolean;
		label?: string;
		description?: string;
		disabled?: boolean;
		/** Accessible name when there is no visible label. */
		ariaLabel?: string;
		/** Set to submit the value with a native form (bits-ui renders a hidden input). */
		name?: string;
		id?: string;
		onCheckedChange?: (checked: boolean) => void;
	}

	const uid = $props.id();

	let {
		checked = $bindable(false),
		label,
		description,
		disabled = false,
		ariaLabel,
		name,
		id = `switch-${uid}`,
		onCheckedChange
	}: Props = $props();

	const descriptionId = $derived(`${id}-description`);
</script>

<div class="flex items-center justify-between gap-4">
	{#if label}
		<div class="flex flex-col">
			<label
				for={id}
				class="text-sm font-semibold text-text {disabled
					? 'cursor-not-allowed opacity-50'
					: 'cursor-pointer'}"
			>
				{label}
			</label>
			{#if description}
				<span id={descriptionId} class="text-xs text-text-muted">{description}</span>
			{/if}
		</div>
	{/if}

	<Switch.Root
		{id}
		bind:checked
		{disabled}
		{name}
		{onCheckedChange}
		aria-label={ariaLabel ?? (label ? undefined : m.use_setting())}
		aria-describedby={label && description ? descriptionId : undefined}
		class="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent bg-border transition-colors duration-200 ease-in-out outline-none focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:ring-offset-1 focus-visible:ring-offset-bg data-disabled:cursor-not-allowed data-disabled:opacity-50 data-[state=checked]:bg-brand"
	>
		<Switch.Thumb
			class="pointer-events-none block h-6 w-6 translate-x-0 rounded-full bg-white shadow-sm transition-transform duration-200 ease-in-out data-[state=checked]:translate-x-5"
		/>
	</Switch.Root>
</div>
