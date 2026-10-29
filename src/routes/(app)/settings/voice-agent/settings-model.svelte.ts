import { ApiClientError } from '$lib/api/client';
import {
	discardVoiceAgentDraft,
	getVoiceAgentConfig,
	publishVoiceAgentDraft,
	restoreVoiceAgentConfigVersion,
	saveVoiceAgentDraft
} from '$lib/api/voice-agent';
import type {
	VoiceAgentConfig,
	VoiceAgentConfigState,
	VoiceAgentSettings,
	VoiceAgentSettingsErrorData,
	VoiceAgentSettingsOptions
} from '$lib/types/api';
import { VOICE_AGENT_SETTINGS_SCHEMA_VERSION } from './mappers';

/** The draft changed on the server since it was loaded (someone else saved). */
export const isDraftConflict = (error: unknown) =>
	error instanceof ApiClientError &&
	(error.status === 412 ||
		error.code === 'VOICE_AGENT_DRAFT_EXISTS' ||
		error.code === 'VOICE_AGENT_DRAFT_NOT_FOUND');

/** Field errors of a 422 from the server, if that is what the error is. */
export const settingsFieldErrors = (error: unknown): Record<string, string> | null => {
	if (!(error instanceof ApiClientError) || error.code !== 'VOICE_AGENT_SETTINGS_INVALID') {
		return null;
	}
	return (error.data as VoiceAgentSettingsErrorData | undefined)?.fields ?? {};
};

/**
 * The voice agent settings as the server has them, shared by the editor and
 * the history. Every operation replaces the server state from the response
 * and bumps `syncCount`, which the editor watches to reset its form.
 */
export class VoiceAgentSettingsModel {
	published = $state.raw<VoiceAgentConfig | null>(null);
	draft = $state.raw<VoiceAgentConfig | null>(null);
	options = $state.raw<VoiceAgentSettingsOptions>() as VoiceAgentSettingsOptions;
	syncCount = $state(0);
	/** Set by the editor; checked before restoring over it. */
	hasUnsavedChanges = $state(false);
	/** Set by the editor: what it holds now, saved or not, for test calls. */
	editorSettings = $state.raw<VoiceAgentSettings | null>(null);

	constructor(state: VoiceAgentConfigState) {
		this.adopt(state);
	}

	/** The settings the editor starts from: the draft, else the live version. */
	get baseline(): VoiceAgentSettings {
		return (
			this.draft?.settings ??
			this.published?.settings ?? { schema_version: VOICE_AGENT_SETTINGS_SCHEMA_VERSION }
		);
	}

	get liveSettings(): VoiceAgentSettings {
		return this.published?.settings ?? { schema_version: VOICE_AGENT_SETTINGS_SCHEMA_VERSION };
	}

	async save(settings: VoiceAgentSettings): Promise<void> {
		const response = await saveVoiceAgentDraft(settings, this.draft?.revision ?? null);
		this.setDraft(response.data);
	}

	async discard(): Promise<void> {
		if (!this.draft) return;
		await discardVoiceAgentDraft(this.draft.revision);
		this.setDraft(null);
	}

	async publish(changeNote: string): Promise<VoiceAgentConfig> {
		if (!this.draft) throw new Error('There is no draft to publish.');
		const response = await publishVoiceAgentDraft(this.draft.revision, changeNote);
		this.published = response.data;
		this.setDraft(null);
		return response.data;
	}

	async restore(version: number): Promise<void> {
		const response = await restoreVoiceAgentConfigVersion(version, this.draft?.revision ?? null);
		this.setDraft(response.data);
	}

	async reload(): Promise<void> {
		const response = await getVoiceAgentConfig();
		this.adopt(response.data);
	}

	private adopt(state: VoiceAgentConfigState) {
		this.published = state.published;
		this.options = state.options;
		this.setDraft(state.draft);
	}

	private setDraft(draft: VoiceAgentConfig | null) {
		this.draft = draft;
		this.syncCount++;
	}
}
