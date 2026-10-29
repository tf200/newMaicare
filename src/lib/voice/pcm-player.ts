import { int16ToFloat32 } from './pcm';

/** Plays the agent's 16-bit PCM chunks back to back; flush stops it at once. */
export class PcmPlayer {
	private playHead = 0;
	private readonly playing = new Set<AudioBufferSourceNode>();

	constructor(
		private readonly context: AudioContext,
		private readonly sampleRate: number
	) {}

	play(chunk: ArrayBuffer) {
		const samples = int16ToFloat32(new Int16Array(chunk));
		if (samples.length === 0) return;
		const buffer = this.context.createBuffer(1, samples.length, this.sampleRate);
		buffer.copyToChannel(samples, 0);
		const source = this.context.createBufferSource();
		source.buffer = buffer;
		source.connect(this.context.destination);
		const at = Math.max(this.context.currentTime + 0.03, this.playHead);
		source.start(at);
		this.playHead = at + buffer.duration;
		this.playing.add(source);
		source.onended = () => this.playing.delete(source);
	}

	/** Stops everything queued, for when the employee interrupts. */
	flush() {
		for (const source of this.playing) {
			try {
				source.stop();
			} catch {
				// Already stopped.
			}
		}
		this.playing.clear();
		this.playHead = 0;
	}
}
