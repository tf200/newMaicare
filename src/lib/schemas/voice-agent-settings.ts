import * as v from 'valibot';
import type { VoiceAgentSettingsOptions } from '$lib/types/api';

export interface VoiceAgentSettingsValidationMessages {
	tooLong: (max: number) => string;
	tooManyTopics: (max: number) => string;
	invalidChoice: string;
	outOfRange: (min: number, max: number) => string;
}

const length = (value: string) => [...value.trim()].length;

/**
 * Mirrors the server's checks for fast feedback; limits and choices come from
 * the server's options. '' means "use the default" for every choice.
 */
export function createVoiceAgentSettingsSchema(
	options: VoiceAgentSettingsOptions,
	messages: VoiceAgentSettingsValidationMessages
) {
	const { limits } = options;
	const text = (max: number) =>
		v.pipe(
			v.string(),
			v.check((value) => length(value) <= max, messages.tooLong(max))
		);
	const choice = (values: string[]) =>
		v.pipe(
			v.string(),
			v.check((value) => value === '' || values.includes(value), messages.invalidChoice)
		);
	const range = (min: number, max: number) =>
		v.pipe(
			v.string(),
			v.check(
				(value) => {
					if (value.trim() === '') return true;
					const n = Number(value);
					return Number.isInteger(n) && n >= min && n <= max;
				},
				messages.outOfRange(min, max)
			)
		);

	return v.object({
		conversation_style: text(limits.conversation_style_length),
		greeting: text(limits.greeting_length),
		report_guidelines: text(limits.report_guidelines_length),
		follow_up_topics: v.pipe(
			v.array(text(limits.follow_up_topic_length)),
			v.check(
				(topics) => topics.filter((topic) => topic.trim() !== '').length <= limits.follow_up_topics,
				messages.tooManyTopics(limits.follow_up_topics)
			)
		),
		default_language: choice(options.languages),
		voice_name: choice(options.voices),
		end_of_speech_sensitivity: choice(options.end_of_speech_sensitivities),
		silence_duration_ms: range(limits.min_silence_duration_ms, limits.max_silence_duration_ms),
		recent_report_days: range(limits.min_recent_report_days, limits.max_recent_report_days),
		reports_per_client: range(0, limits.max_reports_per_client)
	});
}

export function createPublishVoiceAgentSchema(
	maxLength: number,
	messages: { required: string; tooLong: string }
) {
	return v.object({
		change_note: v.pipe(
			v.string(),
			v.trim(),
			v.minLength(1, messages.required),
			v.maxLength(maxLength, messages.tooLong)
		)
	});
}
