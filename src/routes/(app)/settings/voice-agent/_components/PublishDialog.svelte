<script lang="ts">
	import { untrack } from 'svelte';
	import { defaults, superForm } from 'sveltekit-superforms';
	import { valibotClient } from 'sveltekit-superforms/adapters';
	import Button from '$lib/components/ui/Button.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Textarea from '$lib/components/ui/Textarea.svelte';
	import { m } from '$lib/paraglide/messages';
	import { createPublishVoiceAgentSchema } from '$lib/schemas/voice-agent-settings';
	import type { VoiceAgentSettings, VoiceAgentSettingsOptions } from '$lib/types/api';
	import { formatFormError } from '$lib/utils/form-errors';
	import { getFormErrorNavigationOptions } from '$lib/utils/form-navigation';
	import SettingsDiff from './SettingsDiff.svelte';

	interface Props {
		open: boolean;
		live: VoiceAgentSettings | null;
		draft: VoiceAgentSettings;
		options: VoiceAgentSettingsOptions;
		onPublish: (changeNote: string) => Promise<void>;
	}

	let { open = $bindable(), live, draft, options, onPublish }: Props = $props();

	const uid = $props.id();
	let publishError = $state('');

	// The limit comes from the server and does not change while the page is open.
	const maxLength = untrack(() => options.limits.change_note_length);
	const schema = createPublishVoiceAgentSchema(maxLength, {
		required: m.voice_agent_change_note_required(),
		tooLong: m.voice_agent_change_note_too_long({ max: maxLength })
	});

	const { form, errors, enhance, submitting, delayed, reset } = superForm(
		defaults({ change_note: '' }, valibotClient(schema)),
		{
			validators: valibotClient(schema),
			id: 'voice-agent-publish',
			SPA: true,
			dataType: 'json',
			resetForm: false,
			// The model updates from the response; reloading the page data would
			// remount the editor and lose unsaved changes.
			invalidateAll: false,
			...getFormErrorNavigationOptions(),
			onUpdate: async ({ form: result }) => {
				if (!result.valid) return;
				publishError = '';
				try {
					await onPublish(result.data.change_note);
					close();
				} catch (error) {
					publishError =
						error instanceof Error ? error.message : m.voice_agent_publish_error_title();
				}
			}
		}
	);
	const enhanceAttachment = (node: HTMLFormElement) => {
		const action = enhance(node);
		return () => action.destroy();
	};

	function close() {
		open = false;
		reset({ data: { change_note: '' } });
		publishError = '';
	}
</script>

<Modal
	bind:open
	title={m.voice_agent_publish_title()}
	description={m.voice_agent_publish_description()}
	size="lg"
	onClose={close}
	dismissible={!$submitting}
>
	<form id={`${uid}-publish`} {@attach enhanceAttachment} class="space-y-5">
		<section class="space-y-2">
			<h3 class="text-sm font-semibold text-text">{m.voice_agent_publish_changes()}</h3>
			<SettingsDiff
				before={live}
				after={draft}
				{options}
				emptyText={m.voice_agent_publish_no_changes()}
			/>
		</section>
		<div>
			<Textarea
				name="change_note"
				label={m.voice_agent_change_note()}
				bind:value={$form.change_note}
				error={formatFormError($errors.change_note)}
				maxlength={maxLength}
				rows={3}
				required
			/>
			<p class="mt-1.5 text-xs text-text-muted">{m.voice_agent_change_note_hint()}</p>
		</div>
		{#if publishError}
			<InlineErrorBanner title={m.voice_agent_publish_error_title()} message={publishError} />
		{/if}
	</form>
	{#snippet footer()}
		<div class="flex justify-end gap-2">
			<Button variant="ghost" onclick={close} disabled={$submitting}>{m.cancel()}</Button>
			<Button type="submit" form={`${uid}-publish`} isLoading={$delayed} disabled={$submitting}>
				{m.voice_agent_publish_confirm()}
			</Button>
		</div>
	{/snippet}
</Modal>
