import {
	emptyTimeline,
	reduceTimeline,
	type CallTimeline,
	type VoiceServerMessage
} from './call-timeline';
import { requestMicrophone, startMicCapture, type MicCapture } from './mic-capture';
import { PcmPlayer } from './pcm-player';

export type VoiceCallStatus =
	'idle' | 'requesting_mic' | 'connecting' | 'live' | 'ended' | 'failed';

/** Why a call could not start or stopped unexpectedly. */
export type VoiceCallFailure =
	'microphone_denied' | 'microphone_missing' | 'microphone_unsupported' | 'connection' | 'start';

/**
 * One live voice call over the agent's WebSocket protocol: microphone audio
 * in, agent audio out, and a timeline of everything the agent does. A call
 * never reconnects; start a new one instead. Call dispose when the owner
 * goes away.
 */
export class VoiceCall {
	status = $state<VoiceCallStatus>('idle');
	timeline = $state.raw<CallTimeline>(emptyTimeline());
	/** Microphone peak level of the last chunk, 0..1. */
	level = $state(0);
	muted = $state(false);
	failure = $state<VoiceCallFailure | null>(null);
	failureDetail = $state('');

	private socket: WebSocket | null = null;
	private context: AudioContext | null = null;
	private stream: MediaStream | null = null;
	private capture: MicCapture | null = null;
	private player: PcmPlayer | null = null;

	get active() {
		return (
			this.status === 'requesting_mic' || this.status === 'connecting' || this.status === 'live'
		);
	}

	/**
	 * Starts the call. connectUrl runs after the microphone is granted, so a
	 * prepared session or ticket is not used up when the microphone is denied.
	 */
	async start(connectUrl: () => Promise<string>): Promise<void> {
		if (this.active) return;
		this.reset();
		if (!navigator.mediaDevices?.getUserMedia) {
			this.fail('microphone_unsupported');
			return;
		}

		this.status = 'requesting_mic';
		// Created in the click handler's turn so browsers allow audio playback.
		this.context = new AudioContext();
		let stream: MediaStream;
		try {
			stream = await requestMicrophone();
		} catch (error) {
			const name = error instanceof DOMException ? error.name : '';
			this.fail(name === 'NotFoundError' ? 'microphone_missing' : 'microphone_denied');
			return;
		}
		if (this.status !== 'requesting_mic') {
			// Hung up while the browser was asking.
			stream.getTracks().forEach((track) => track.stop());
			return;
		}
		this.stream = stream;

		this.status = 'connecting';
		let url: string;
		try {
			url = await connectUrl();
		} catch (error) {
			this.fail('start', error instanceof Error ? error.message : '');
			return;
		}
		if (this.status !== 'connecting') return;

		const socket = new WebSocket(url);
		socket.binaryType = 'arraybuffer';
		this.socket = socket;
		socket.onmessage = (event) => this.onMessage(event);
		socket.onopen = () => void this.startMicrophone();
		socket.onclose = () => {
			if (this.socket !== socket) return;
			// Closed before the server said why: the upgrade was refused or the
			// connection dropped.
			if (this.timeline.ended) this.finish();
			else this.fail('connection');
		};
	}

	sendText(text: string) {
		const trimmed = text.trim();
		if (!trimmed || this.socket?.readyState !== WebSocket.OPEN) return;
		this.socket.send(JSON.stringify({ type: 'text', text: trimmed }));
		// Typed turns are not transcribed by the server; show them right away.
		this.timeline = reduceTimeline(this.timeline, {
			type: 'transcript',
			role: 'user',
			text: trimmed,
			final: true
		});
	}

	toggleMute() {
		this.muted = !this.muted;
	}

	/** Hangs up. */
	end() {
		if (this.socket?.readyState === WebSocket.OPEN) {
			this.socket.send(JSON.stringify({ type: 'end_call' }));
		}
		if (this.active) this.finish();
	}

	dispose() {
		this.end();
		this.teardown();
	}

	private async startMicrophone() {
		if (!this.context || !this.stream) return;
		try {
			await this.context.resume();
			this.capture = await startMicCapture(this.context, this.stream, (pcm, level) => {
				this.level = level;
				// Keep sending silence while muted so the agent notices the pause.
				if (this.muted) new Int16Array(pcm).fill(0);
				if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(pcm);
			});
			if (this.status === 'connecting') this.status = 'live';
		} catch (error) {
			this.fail('start', error instanceof Error ? error.message : '');
		}
	}

	private onMessage(event: MessageEvent) {
		if (event.data instanceof ArrayBuffer) {
			this.player?.play(event.data);
			return;
		}
		let message: VoiceServerMessage;
		try {
			message = JSON.parse(event.data as string) as VoiceServerMessage;
		} catch {
			return;
		}
		this.timeline = reduceTimeline(this.timeline, message);
		if (message.type === 'call_started' && this.context) {
			this.player = new PcmPlayer(this.context, this.timeline.outputSampleRate);
		}
		if (message.type === 'interrupted') this.player?.flush();
	}

	private reset() {
		this.timeline = emptyTimeline();
		this.failure = null;
		this.failureDetail = '';
		this.muted = false;
		this.level = 0;
	}

	private fail(failure: VoiceCallFailure, detail = '') {
		this.failure = failure;
		this.failureDetail = detail;
		this.status = 'failed';
		this.teardown();
	}

	private finish() {
		this.status = 'ended';
		this.teardown();
	}

	private teardown() {
		this.player?.flush();
		this.player = null;
		this.capture?.stop();
		this.capture = null;
		this.stream?.getTracks().forEach((track) => track.stop());
		this.stream = null;
		void this.context?.close().catch(() => undefined);
		this.context = null;
		if (this.socket) {
			const socket = this.socket;
			this.socket = null;
			socket.onclose = null;
			socket.onmessage = null;
			if (socket.readyState <= WebSocket.OPEN) socket.close();
		}
		this.level = 0;
	}
}
