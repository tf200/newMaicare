<!--
	Checkbox: one yes/no item in a list or form, with an optional label and error text.
	Built on bits-ui Checkbox (role="checkbox", aria-checked incl. "mixed", Space to toggle,
	Enter ignored per WAI-ARIA, hidden native input when `name` is set so forms still submit).
	Clicking the label toggles it because the label points at the checkbox button via `for`.
-->
<script lang="ts">
	import { Checkbox } from 'bits-ui';

	interface Props {
		label?: string;
		error?: string;
		checked?: boolean;
		/** "Some but not all" state. Cleared by bits-ui as soon as the user toggles. */
		indeterminate?: boolean;
		disabled?: boolean;
		required?: boolean;
		/** Set to submit the value with a native form (bits-ui renders a hidden input). */
		name?: string;
		value?: string;
		id?: string;
		/** Accessible name when there is no visible label (e.g. a row checkbox in a table). */
		ariaLabel?: string;
		class?: string;
		onCheckedChange?: (checked: boolean) => void;
	}

	const uid = $props.id();

	let {
		label,
		error,
		checked = $bindable(false),
		indeterminate = $bindable(false),
		disabled = false,
		required = false,
		name,
		value,
		id = `checkbox-${uid}`,
		ariaLabel,
		class: className = '',
		onCheckedChange
	}: Props = $props();

	const errorId = $derived(`${id}-error`);
</script>

<div class="space-y-2">
	<div class="flex items-center gap-3">
		<Checkbox.Root
			{id}
			bind:checked
			bind:indeterminate
			{disabled}
			{required}
			{name}
			{value}
			{onCheckedChange}
			aria-label={ariaLabel}
			aria-invalid={error ? true : undefined}
			aria-describedby={error ? errorId : undefined}
			class="peer flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 bg-surface text-btn-primary-text transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:ring-offset-1 focus-visible:ring-offset-bg data-disabled:cursor-not-allowed data-disabled:opacity-50 data-[state=checked]:border-brand data-[state=checked]:bg-brand data-[state=indeterminate]:border-brand data-[state=indeterminate]:bg-brand {error
				? 'border-error'
				: 'border-border'} {className}"
		>
			{#snippet children({ checked, indeterminate })}
				{#if indeterminate}
					<svg
						class="h-4 w-4"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						stroke-width="3"
						aria-hidden="true"
					>
						<path stroke-linecap="round" d="M6 12h12" />
					</svg>
				{:else}
					<svg
						class="h-4 w-4 transition-transform {checked ? 'scale-100' : 'scale-0'}"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						stroke-width="3"
						aria-hidden="true"
					>
						<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
					</svg>
				{/if}
			{/snippet}
		</Checkbox.Root>
		{#if label}
			<label
				for={id}
				class="cursor-pointer text-sm font-semibold text-text-muted select-none peer-data-disabled:cursor-not-allowed peer-data-disabled:opacity-50"
			>
				{label}
			</label>
		{/if}
	</div>
	{#if error}
		<p id={errorId} class="ml-1 text-xs font-medium text-error">{error}</p>
	{/if}
</div>
