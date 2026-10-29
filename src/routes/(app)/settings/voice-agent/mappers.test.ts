import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { changedSettingsFields, fromSettingsForm, sameSettings, toSettingsForm } from './mappers';

describe('voice agent settings mappers', () => {
	test('round-trips stored settings', () => {
		const stored = {
			schema_version: 1,
			greeting: 'Good evening',
			follow_up_topics: ['sleep'],
			voice_name: 'Kore',
			end_of_speech_sensitivity: 'low' as const,
			silence_duration_ms: 800,
			reports_per_client: 0
		};
		assert.deepEqual(fromSettingsForm(toSettingsForm(stored)), stored);
	});

	test('leaves out empty fields so they use their defaults', () => {
		const form = toSettingsForm(null);
		form.greeting = '  \n ';
		form.follow_up_topics = ['  ', ' school   results '];
		assert.deepEqual(fromSettingsForm(form), {
			schema_version: 1,
			follow_up_topics: ['school results']
		});
	});

	test('cleans text the way the server does', () => {
		const form = toSettingsForm(null);
		form.conversation_style = '  Be   warm.\n\n\n\nOne question  at a time. ';
		assert.equal(fromSettingsForm(form).conversation_style, 'Be warm.\n\nOne question at a time.');
	});

	test('lists changed fields in display order and ignores formatting', () => {
		const before = { schema_version: 1, greeting: 'Hi', recent_report_days: 7 };
		assert.deepEqual(
			changedSettingsFields(before, {
				schema_version: 1,
				greeting: 'Hello',
				reports_per_client: 2
			}),
			['greeting', 'recent_report_days', 'reports_per_client']
		);
		assert.equal(
			sameSettings(before, { schema_version: 1, greeting: ' Hi ', recent_report_days: 7 }),
			true
		);
		assert.equal(sameSettings(null, { schema_version: 1 }), true);
	});
});
