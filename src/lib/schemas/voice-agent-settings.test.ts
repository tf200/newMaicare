import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import * as v from 'valibot';
import type { VoiceAgentSettingsOptions } from '$lib/types/api';
import { createVoiceAgentSettingsSchema } from './voice-agent-settings';

const options: VoiceAgentSettingsOptions = {
	languages: ['English', 'Dutch'],
	voices: ['Kore', 'Puck'],
	end_of_speech_sensitivities: ['low', 'high'],
	limits: {
		conversation_style_length: 10,
		greeting_length: 10,
		report_guidelines_length: 10,
		follow_up_topics: 2,
		follow_up_topic_length: 5,
		min_silence_duration_ms: 300,
		max_silence_duration_ms: 2000,
		min_recent_report_days: 1,
		max_recent_report_days: 30,
		max_reports_per_client: 5,
		change_note_length: 500
	},
	defaults: { language: 'English', recent_report_days: 14, reports_per_client: 3 }
};

const schema = createVoiceAgentSettingsSchema(options, {
	tooLong: (max) => `max ${max}`,
	tooManyTopics: (max) => `max ${max} topics`,
	invalidChoice: 'invalid',
	outOfRange: (min, max) => `${min}-${max}`
});

const empty = {
	conversation_style: '',
	greeting: '',
	report_guidelines: '',
	follow_up_topics: [],
	default_language: '',
	voice_name: '',
	end_of_speech_sensitivity: '',
	silence_duration_ms: '',
	recent_report_days: '',
	reports_per_client: ''
};

const errorPaths = (input: unknown) => {
	const result = v.safeParse(schema, input);
	return result.success ? [] : result.issues.map((issue) => v.getDotPath(issue));
};

describe('createVoiceAgentSettingsSchema', () => {
	test('accepts all defaults', () => {
		assert.deepEqual(errorPaths(empty), []);
	});

	test('accepts values within the server limits', () => {
		assert.deepEqual(
			errorPaths({
				...empty,
				greeting: '  0123456789  ',
				follow_up_topics: ['sleep', '', 'meds'],
				default_language: 'Dutch',
				voice_name: 'Kore',
				end_of_speech_sensitivity: 'low',
				silence_duration_ms: '300',
				recent_report_days: '30',
				reports_per_client: '0'
			}),
			[]
		);
	});

	test('rejects what the server would reject', () => {
		assert.deepEqual(
			errorPaths({
				...empty,
				greeting: '01234567890',
				follow_up_topics: ['sleep', 'meds', 'food'],
				voice_name: 'Nobody',
				silence_duration_ms: '250',
				recent_report_days: '7.5',
				reports_per_client: '6'
			}).sort(),
			[
				'follow_up_topics',
				'greeting',
				'recent_report_days',
				'reports_per_client',
				'silence_duration_ms',
				'voice_name'
			]
		);
		assert.deepEqual(errorPaths({ ...empty, follow_up_topics: ['medication'] }), [
			'follow_up_topics.0'
		]);
	});
});
