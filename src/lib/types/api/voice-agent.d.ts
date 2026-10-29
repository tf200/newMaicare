/** Agent settings as the API stores them. A missing field means "use the default". */
export interface VoiceAgentSettings {
	schema_version: number;
	conversation_style?: string;
	greeting?: string;
	report_guidelines?: string;
	follow_up_topics?: string[];
	default_language?: string;
	voice_name?: string;
	end_of_speech_sensitivity?: 'low' | 'high';
	silence_duration_ms?: number;
	recent_report_days?: number;
	reports_per_client?: number;
}

export type VoiceAgentConfigStatus = 'draft' | 'published' | 'archived';

export interface VoiceAgentConfig {
	id: string;
	status: VoiceAgentConfigStatus;
	version: number | null;
	settings: VoiceAgentSettings;
	change_note: string | null;
	based_on_version: number | null;
	revision: number;
	created_by_name: string;
	created_at: string;
	updated_by_name: string;
	updated_at: string;
	published_by_name?: string;
	published_at: string | null;
}

export interface VoiceAgentSettingsLimits {
	conversation_style_length: number;
	greeting_length: number;
	report_guidelines_length: number;
	follow_up_topics: number;
	follow_up_topic_length: number;
	min_silence_duration_ms: number;
	max_silence_duration_ms: number;
	min_recent_report_days: number;
	max_recent_report_days: number;
	max_reports_per_client: number;
	change_note_length: number;
}

export interface VoiceAgentSettingsOptions {
	languages: string[];
	voices: string[];
	end_of_speech_sensitivities: string[];
	limits: VoiceAgentSettingsLimits;
	defaults: {
		language: string;
		recent_report_days: number;
		reports_per_client: number;
	};
}

export interface VoiceAgentConfigState {
	published: VoiceAgentConfig | null;
	draft: VoiceAgentConfig | null;
	options: VoiceAgentSettingsOptions;
}

/** data of a 422 VOICE_AGENT_SETTINGS_INVALID error: field name to message. */
export interface VoiceAgentSettingsErrorData {
	fields: Record<string, string>;
}

/** Which settings a test call uses. */
export type VoicePlaygroundSource = 'draft' | 'published' | 'version' | 'custom';

export interface VoicePlaygroundCaller {
	/** Optional: call as this name instead of the sample employee. */
	employee_name?: string;
	/** Optional: the caller's own language, which wins over the default. */
	employee_language?: string;
}

export interface VoicePlaygroundPreviewRequest extends VoicePlaygroundCaller {
	settings: VoiceAgentSettings;
}

export interface VoicePlaygroundSessionRequest extends VoicePlaygroundCaller {
	source: VoicePlaygroundSource;
	version?: number;
	settings?: VoiceAgentSettings;
}

export interface VoicePlaygroundPreview {
	instructions: string;
	employee: { name: string; language: string };
	clients: { id: string; name: string; recent_reports: number }[];
}

export interface VoicePlaygroundSession extends VoicePlaygroundPreview {
	session_id: string;
	expires_at: string;
	source: VoicePlaygroundSource;
	version: number | null;
	draft_revision: number | null;
}
