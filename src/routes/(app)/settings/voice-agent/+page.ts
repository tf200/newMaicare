import type { PageLoad } from './$types';
import { listVoiceAgentConfigVersions } from '$lib/api/voice-agent';
import type { VoiceAgentConfig } from '$lib/types/api';
import { VOICE_AGENT_VERSIONS_PAGE_SIZE } from './mappers';
import type { VoiceAgentTab } from './types';

export interface VoiceAgentVersionsLoadResult {
	versions: VoiceAgentConfig[];
	count: number;
	loadError: string | null;
}

export interface VoiceAgentPageData {
	initial: { tab: VoiceAgentTab; page: number };
	versionsData: Promise<VoiceAgentVersionsLoadResult> | null;
}

export const load: PageLoad = ({ url, fetch, depends }) => {
	const tab: VoiceAgentTab = url.searchParams.get('tab') === 'history' ? 'history' : 'settings';
	const requestedPage = Number(url.searchParams.get('page'));
	const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

	let versionsData: Promise<VoiceAgentVersionsLoadResult> | null = null;
	if (tab === 'history') {
		depends('app:voice-agent:versions');
		versionsData = listVoiceAgentConfigVersions(
			{ page, pageSize: VOICE_AGENT_VERSIONS_PAGE_SIZE },
			{ fetchFn: fetch }
		)
			.then((response): VoiceAgentVersionsLoadResult => ({
				versions: response.data.results,
				count: response.data.count,
				loadError: null
			}))
			.catch((reason): VoiceAgentVersionsLoadResult => ({
				versions: [],
				count: 0,
				loadError: reason instanceof Error ? reason.message : 'Failed to load the versions.'
			}));
	}
	return { initial: { tab, page }, versionsData } satisfies VoiceAgentPageData;
};
