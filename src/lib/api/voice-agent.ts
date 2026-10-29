import { PUBLIC_API_URL } from '$env/static/public';
import { api, type ApiRequestOptions } from '$lib/api/client';
import type {
	ApiEnvelope,
	PaginatedResponse,
	VoiceAgentConfig,
	VoiceAgentConfigState,
	VoiceAgentSettings,
	VoicePlaygroundPreview,
	VoicePlaygroundPreviewRequest,
	VoicePlaygroundSession,
	VoicePlaygroundSessionRequest
} from '$lib/types/api';

const ifMatch = (revision: number) => ({ headers: { 'If-Match': `"${revision}"` } });

export function getVoiceAgentConfig(options: ApiRequestOptions = {}) {
	return api.get<ApiEnvelope<VoiceAgentConfigState>>('/voice-agent/config', options);
}

/** Creates the draft (revision null) or replaces its settings. */
export function saveVoiceAgentDraft(settings: VoiceAgentSettings, revision: number | null) {
	return api.put<ApiEnvelope<VoiceAgentConfig>>(
		'/voice-agent/config/draft',
		settings,
		revision === null ? {} : ifMatch(revision)
	);
}

export function discardVoiceAgentDraft(revision: number) {
	return api.delete<ApiEnvelope<unknown>>('/voice-agent/config/draft', ifMatch(revision));
}

export function publishVoiceAgentDraft(revision: number, changeNote: string) {
	return api.post<ApiEnvelope<VoiceAgentConfig>>(
		'/voice-agent/config/draft/publish',
		{ change_note: changeNote },
		ifMatch(revision)
	);
}

export function listVoiceAgentConfigVersions(
	params: { page: number; pageSize: number },
	options: ApiRequestOptions = {}
) {
	const search = new URLSearchParams({
		page: String(params.page),
		page_size: String(params.pageSize)
	});
	return api.get<ApiEnvelope<PaginatedResponse<VoiceAgentConfig>>>(
		`/voice-agent/config/versions?${search.toString()}`,
		options
	);
}

export function getVoiceAgentConfigVersion(version: number, options: ApiRequestOptions = {}) {
	return api.get<ApiEnvelope<VoiceAgentConfig>>(`/voice-agent/config/versions/${version}`, options);
}

/** Copies a version into the draft; pass the draft revision when a draft exists. */
export function restoreVoiceAgentConfigVersion(version: number, revision: number | null) {
	return api.post<ApiEnvelope<VoiceAgentConfig>>(
		`/voice-agent/config/versions/${version}/restore`,
		undefined,
		revision === null ? {} : ifMatch(revision)
	);
}

/** Renders the instructions a test call would start with; calls no model. */
export function previewVoicePlayground(
	payload: VoicePlaygroundPreviewRequest,
	options: ApiRequestOptions = {}
) {
	return api.post<ApiEnvelope<VoicePlaygroundPreview>>(
		'/voice-agent/playground/preview',
		payload,
		options
	);
}

/** Prepares a test call; the session works once, within two minutes. */
export function createVoicePlaygroundSession(payload: VoicePlaygroundSessionRequest) {
	return api.post<ApiEnvelope<VoicePlaygroundSession>>('/voice-agent/playground/sessions', payload);
}

/**
 * The WebSocket URL of a prepared test call, with a fresh one-time ticket
 * (browsers can't send auth headers on WebSockets).
 */
export async function voicePlaygroundCallUrl(sessionId: string): Promise<string> {
	const response = await api.post<ApiEnvelope<{ ticket: string }>>('/auth/ws-ticket', {});
	const base = PUBLIC_API_URL.replace(/^http/, 'ws').replace(/\/$/, '');
	const search = new URLSearchParams({ session: sessionId, ticket: response.data.ticket });
	return `${base}/voice-agent/playground/call?${search.toString()}`;
}
