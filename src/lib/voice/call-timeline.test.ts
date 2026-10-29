import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { emptyTimeline, reduceTimeline, type VoiceServerMessage } from './call-timeline';

const run = (messages: VoiceServerMessage[]) => messages.reduce(reduceTimeline, emptyTimeline());

describe('reduceTimeline', () => {
	test('builds speech bubbles from partial and final transcripts', () => {
		const state = run([
			{
				type: 'call_started',
				clients: [{ id: 'c1', name: 'Lars Hendriks' }],
				input_sample_rate: 16000,
				output_sample_rate: 24000,
				dry_run: true
			},
			{ type: 'transcript', role: 'agent', text: 'Good ' },
			{ type: 'transcript', role: 'agent', text: 'evening' },
			{ type: 'transcript', role: 'user', text: 'Hi' },
			{ type: 'transcript', role: 'agent', text: 'Good evening, Alex.', final: true },
			{ type: 'turn_complete' },
			{ type: 'transcript', role: 'agent', text: 'How was Lars?' }
		]);
		assert.equal(state.dryRun, true);
		assert.deepEqual(state.clients, [{ id: 'c1', name: 'Lars Hendriks' }]);
		assert.deepEqual(
			state.entries.map((e) => (e.kind === 'speech' ? [e.role, e.text, e.final] : e.kind)),
			[
				['agent', 'Good evening, Alex.', true],
				['user', 'Hi', false],
				['agent', 'How was Lars?', false]
			]
		);
		assert.equal(state.agentSpeaking, true);
	});

	test('pairs tool results with their calls and marks refusals', () => {
		const state = run([
			{ type: 'tool_call', tool: 'save_client_report', data: { client_id: 'c1' } },
			{ type: 'tool_call', tool: 'finalize_call', data: { employee_confirmed: true } },
			{ type: 'tool_result', tool: 'save_client_report', data: { status: 'draft_saved' } },
			{ type: 'tool_result', tool: 'finalize_call', data: { error: 'not submitted: ask first' } }
		]);
		const tools = state.entries.filter((e) => e.kind === 'tool');
		assert.equal(tools.length, 2);
		assert.deepEqual(
			tools.map((t) => (t.kind === 'tool' ? [t.tool, t.failed, t.result] : null)),
			[
				['save_client_report', false, { status: 'draft_saved' }],
				['finalize_call', true, { error: 'not submitted: ask first' }]
			]
		);
	});

	test('collects what a test call would have saved', () => {
		const report = {
			client_id: 'c1',
			client_name: 'Lars Hendriks',
			state: 'not_saved' as const,
			report_text: 'Fine.'
		};
		const state = run([
			{ type: 'dry_run_submission', reports: [report] },
			{ type: 'interrupted' },
			{ type: 'call_ended', reason: 'ended' }
		]);
		assert.deepEqual(state.wouldSave, [report]);
		assert.deepEqual(
			state.entries.map((e) => e.kind),
			['would_save', 'interrupted']
		);
		assert.deepEqual(state.ended, { reason: 'ended', text: '' });
	});
});
