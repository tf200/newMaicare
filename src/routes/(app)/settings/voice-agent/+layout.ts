import { error } from '@sveltejs/kit';
import type { LayoutLoad } from './$types';
import { getVoiceAgentConfig } from '$lib/api/voice-agent';
import { PERMISSIONS } from '$lib/config/permissions';
import { getAuthState } from '$lib/state/auth.svelte';
import type { VoiceAgentConfigState } from '$lib/types/api';

export interface VoiceAgentConfigLoadResult {
	config: VoiceAgentConfigState | null;
	loadError: string | null;
}

export interface VoiceAgentLayoutData {
	configData: Promise<VoiceAgentConfigLoadResult>;
}

// The settings load here, not in +page.ts, so switching tabs (a query change)
// doesn't refetch them and reset an editor with unsaved changes.
export const load: LayoutLoad = ({ fetch, depends }) => {
	const auth = getAuthState();
	if (!auth.hasPermission(PERMISSIONS.VOICE_AGENT.SETTINGS_VIEW)) {
		error(403, 'You do not have permission to view the voice agent settings.');
	}
	depends('app:voice-agent:config');
	const configData = getVoiceAgentConfig({ fetchFn: fetch })
		.then((response): VoiceAgentConfigLoadResult => ({ config: response.data, loadError: null }))
		.catch((reason): VoiceAgentConfigLoadResult => ({
			config: null,
			loadError:
				reason instanceof Error ? reason.message : 'Failed to load the voice agent settings.'
		}));
	return { configData } satisfies VoiceAgentLayoutData;
};
