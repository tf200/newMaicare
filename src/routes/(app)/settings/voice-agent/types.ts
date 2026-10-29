export type VoiceAgentTab = 'settings' | 'history';

/**
 * The settings as the editor holds them: every field present, and '' meaning
 * "use the default" for the choices.
 */
export interface VoiceAgentSettingsForm {
	conversation_style: string;
	greeting: string;
	report_guidelines: string;
	follow_up_topics: string[];
	default_language: string;
	voice_name: string;
	end_of_speech_sensitivity: string;
	silence_duration_ms: string;
	recent_report_days: string;
	reports_per_client: string;
}

export type VoiceAgentSettingsField = keyof VoiceAgentSettingsForm;
