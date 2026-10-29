/** A client's report state as the call protocol sends it. */
export interface VoiceCallDraft {
	client_id: string;
	client_name: string;
	state: 'pending' | 'draft' | 'skipped' | 'submitted' | 'not_saved';
	report_type?: string;
	emotional_state?: string;
	title?: string;
	report_text?: string;
	skip_reason?: string;
}

export interface VoiceCallClient {
	id: string;
	name: string;
}

/** JSON messages of the voice call WebSocket (binary frames are audio). */
export type VoiceServerMessage =
	| {
			type: 'call_started';
			clients: VoiceCallClient[];
			input_sample_rate: number;
			output_sample_rate: number;
			dry_run?: boolean;
	  }
	| { type: 'transcript'; role: 'agent' | 'user'; text: string; final?: boolean }
	| { type: 'tool_call'; tool: string; data?: Record<string, unknown> }
	| { type: 'tool_result'; tool: string; data?: Record<string, unknown> }
	| { type: 'drafts'; drafts?: VoiceCallDraft[] }
	| { type: 'dry_run_submission'; reports?: VoiceCallDraft[] }
	| { type: 'turn_complete' }
	| { type: 'interrupted' }
	| { type: 'error'; text?: string }
	| { type: 'call_ended'; reason: string; text?: string };

export type TimelineEntry =
	| { kind: 'speech'; id: number; role: 'agent' | 'user'; text: string; final: boolean }
	| {
			kind: 'tool';
			id: number;
			tool: string;
			args: Record<string, unknown>;
			result: Record<string, unknown> | null;
			/** The tool refused, e.g. finalize_call before the employee agreed. */
			failed: boolean;
	  }
	| { kind: 'interrupted'; id: number }
	| { kind: 'error'; id: number; text: string }
	| { kind: 'would_save'; id: number; reports: VoiceCallDraft[] };

/** Omit applied to each member of a union, keeping it discriminated. */
type NewEntry = TimelineEntry extends infer E
	? E extends TimelineEntry
		? Omit<E, 'id'>
		: never
	: never;

export interface CallTimeline {
	entries: TimelineEntry[];
	clients: VoiceCallClient[];
	drafts: VoiceCallDraft[];
	/** Every report a test call would have saved, in submission order. */
	wouldSave: VoiceCallDraft[];
	dryRun: boolean;
	agentSpeaking: boolean;
	outputSampleRate: number;
	ended: { reason: string; text: string } | null;
	nextId: number;
}

export const emptyTimeline = (): CallTimeline => ({
	entries: [],
	clients: [],
	drafts: [],
	wouldSave: [],
	dryRun: false,
	agentSpeaking: false,
	outputSampleRate: 24000,
	ended: null,
	nextId: 1
});

/** Applies one server message. State is never mutated; a new one is returned. */
export function reduceTimeline(state: CallTimeline, message: VoiceServerMessage): CallTimeline {
	const add = (entry: NewEntry): CallTimeline => ({
		...state,
		entries: [...state.entries, { ...entry, id: state.nextId }],
		nextId: state.nextId + 1
	});

	switch (message.type) {
		case 'call_started':
			return {
				...state,
				clients: message.clients ?? [],
				dryRun: message.dry_run ?? false,
				outputSampleRate: message.output_sample_rate || state.outputSampleRate
			};
		case 'transcript': {
			// Partial chunks extend the open bubble of that speaker; the final
			// message carries the whole utterance and closes it.
			const index = state.entries.findLastIndex(
				(entry) => entry.kind === 'speech' && entry.role === message.role && !entry.final
			);
			const speaking = message.role === 'agent' ? true : state.agentSpeaking;
			if (index === -1) {
				if (!message.text) return state;
				return {
					...add({
						kind: 'speech',
						role: message.role,
						text: message.text,
						final: !!message.final
					}),
					agentSpeaking: speaking
				};
			}
			const open = state.entries[index] as Extract<TimelineEntry, { kind: 'speech' }>;
			const entries = [...state.entries];
			entries[index] = {
				...open,
				text: message.final ? message.text : open.text + message.text,
				final: !!message.final
			};
			return { ...state, entries, agentSpeaking: speaking };
		}
		case 'tool_call':
			return add({
				kind: 'tool',
				tool: message.tool,
				args: message.data ?? {},
				result: null,
				failed: false
			});
		case 'tool_result': {
			const index = state.entries.findLastIndex(
				(entry) => entry.kind === 'tool' && entry.tool === message.tool && entry.result === null
			);
			const result = message.data ?? {};
			const failed = typeof result.error === 'string';
			if (index === -1) {
				return add({ kind: 'tool', tool: message.tool, args: {}, result, failed });
			}
			const entries = [...state.entries];
			entries[index] = {
				...(entries[index] as Extract<TimelineEntry, { kind: 'tool' }>),
				result,
				failed
			};
			return { ...state, entries };
		}
		case 'drafts':
			return { ...state, drafts: message.drafts ?? [] };
		case 'dry_run_submission': {
			const reports = message.reports ?? [];
			return {
				...add({ kind: 'would_save', reports }),
				wouldSave: [...state.wouldSave, ...reports]
			};
		}
		case 'turn_complete':
			return { ...state, agentSpeaking: false };
		case 'interrupted':
			return { ...add({ kind: 'interrupted' }), agentSpeaking: false };
		case 'error':
			return add({ kind: 'error', text: message.text ?? '' });
		case 'call_ended':
			return {
				...state,
				agentSpeaking: false,
				ended: { reason: message.reason, text: message.text ?? '' }
			};
		default:
			return state;
	}
}
