import { m } from '$lib/paraglide/messages';
import type { VoiceAgentSettings, VoiceAgentSettingsOptions } from '$lib/types/api';
import { toSettingsForm } from './mappers';
import type { VoiceAgentSettingsField } from './types';

export function settingsFieldLabel(field: VoiceAgentSettingsField): string {
	switch (field) {
		case 'greeting':
			return m.voice_agent_field_greeting();
		case 'conversation_style':
			return m.voice_agent_field_conversation_style();
		case 'follow_up_topics':
			return m.voice_agent_field_follow_up_topics();
		case 'report_guidelines':
			return m.voice_agent_field_report_guidelines();
		case 'default_language':
			return m.voice_agent_field_default_language();
		case 'voice_name':
			return m.voice_agent_field_voice_name();
		case 'end_of_speech_sensitivity':
			return m.voice_agent_field_end_of_speech();
		case 'silence_duration_ms':
			return m.voice_agent_field_silence();
		case 'recent_report_days':
			return m.voice_agent_field_recent_report_days();
		case 'reports_per_client':
			return m.voice_agent_field_reports_per_client();
	}
}

export const daysLabel = (days: number) =>
	days === 1 ? m.voice_agent_option_one_day() : m.voice_agent_option_days({ days });

export const reportsPerClientLabel = (count: number) =>
	count === 0 ? m.voice_agent_option_none_loaded() : String(count);

export const sensitivityLabel = (value: string) =>
	value === 'low' ? m.voice_agent_option_low() : m.voice_agent_option_high();

/** A setting's value as people read it, with defaults named. */
export function formatSettingValue(
	field: VoiceAgentSettingsField,
	settings: VoiceAgentSettings | null | undefined,
	options: VoiceAgentSettingsOptions
): string {
	const form = toSettingsForm(settings);
	const fallback = m.voice_agent_value_default();
	switch (field) {
		case 'follow_up_topics':
			return form.follow_up_topics.length > 0 ? form.follow_up_topics.join(', ') : fallback;
		case 'default_language':
			return (
				form.default_language ||
				m.voice_agent_option_default_value({ value: options.defaults.language })
			);
		case 'end_of_speech_sensitivity':
			return form.end_of_speech_sensitivity
				? sensitivityLabel(form.end_of_speech_sensitivity)
				: m.voice_agent_option_model_default();
		case 'voice_name':
			return form.voice_name || m.voice_agent_option_model_default();
		case 'silence_duration_ms':
			return form.silence_duration_ms
				? m.voice_agent_option_ms({ ms: form.silence_duration_ms })
				: m.voice_agent_option_model_default();
		case 'recent_report_days':
			return daysLabel(Number(form.recent_report_days || options.defaults.recent_report_days));
		case 'reports_per_client':
			return reportsPerClientLabel(
				Number(form.reports_per_client || options.defaults.reports_per_client)
			);
		default:
			return form[field] || fallback;
	}
}
