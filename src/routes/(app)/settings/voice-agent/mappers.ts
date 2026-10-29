import type { VoiceAgentSettings } from '$lib/types/api';
import type { VoiceAgentSettingsField, VoiceAgentSettingsForm } from './types';

export const VOICE_AGENT_SETTINGS_SCHEMA_VERSION = 1;
export const VOICE_AGENT_VERSIONS_PAGE_SIZE = 10;

export const VOICE_AGENT_SETTINGS_FIELDS: VoiceAgentSettingsField[] = [
	'greeting',
	'conversation_style',
	'follow_up_topics',
	'report_guidelines',
	'default_language',
	'voice_name',
	'end_of_speech_sensitivity',
	'silence_duration_ms',
	'recent_report_days',
	'reports_per_client'
];

const numberText = (value: number | undefined) => (value === undefined ? '' : String(value));

export function toSettingsForm(
	settings: VoiceAgentSettings | null | undefined
): VoiceAgentSettingsForm {
	return {
		conversation_style: settings?.conversation_style ?? '',
		greeting: settings?.greeting ?? '',
		report_guidelines: settings?.report_guidelines ?? '',
		follow_up_topics: [...(settings?.follow_up_topics ?? [])],
		default_language: settings?.default_language ?? '',
		voice_name: settings?.voice_name ?? '',
		end_of_speech_sensitivity: settings?.end_of_speech_sensitivity ?? '',
		silence_duration_ms: numberText(settings?.silence_duration_ms),
		recent_report_days: numberText(settings?.recent_report_days),
		reports_per_client: numberText(settings?.reports_per_client)
	};
}

/** Collapses whitespace inside a line and blank-line runs, like the server does. */
const cleanText = (value: string) =>
	value
		.split('\n')
		.map((line) => line.replace(/\s+/g, ' ').trim())
		.join('\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();

const parseNumber = (value: string) => {
	const trimmed = value.trim();
	return trimmed === '' ? undefined : Number(trimmed);
};

/** The settings to send: empty fields are left out so they use their default. */
export function fromSettingsForm(form: VoiceAgentSettingsForm): VoiceAgentSettings {
	const settings: VoiceAgentSettings = { schema_version: VOICE_AGENT_SETTINGS_SCHEMA_VERSION };
	const text = (key: 'conversation_style' | 'greeting' | 'report_guidelines') => {
		const value = cleanText(form[key]);
		if (value) settings[key] = value;
	};
	text('conversation_style');
	text('greeting');
	text('report_guidelines');
	const topics = form.follow_up_topics
		.map((topic) => topic.replace(/\s+/g, ' ').trim())
		.filter(Boolean);
	if (topics.length > 0) settings.follow_up_topics = topics;
	if (form.default_language) settings.default_language = form.default_language;
	if (form.voice_name) settings.voice_name = form.voice_name;
	if (form.end_of_speech_sensitivity === 'low' || form.end_of_speech_sensitivity === 'high') {
		settings.end_of_speech_sensitivity = form.end_of_speech_sensitivity;
	}
	const silence = parseNumber(form.silence_duration_ms);
	if (silence !== undefined) settings.silence_duration_ms = silence;
	const days = parseNumber(form.recent_report_days);
	if (days !== undefined) settings.recent_report_days = days;
	const perClient = parseNumber(form.reports_per_client);
	if (perClient !== undefined) settings.reports_per_client = perClient;
	return settings;
}

/** The fields whose effective value differs, in display order. */
export function changedSettingsFields(
	before: VoiceAgentSettings | null | undefined,
	after: VoiceAgentSettings | null | undefined
): VoiceAgentSettingsField[] {
	const a = toSettingsForm(fromSettingsForm(toSettingsForm(before)));
	const b = toSettingsForm(fromSettingsForm(toSettingsForm(after)));
	return VOICE_AGENT_SETTINGS_FIELDS.filter(
		(field) => JSON.stringify(a[field]) !== JSON.stringify(b[field])
	);
}

export const sameSettings = (
	a: VoiceAgentSettings | null | undefined,
	b: VoiceAgentSettings | null | undefined
) => changedSettingsFields(a, b).length === 0;
