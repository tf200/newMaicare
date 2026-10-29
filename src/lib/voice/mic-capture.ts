/**
 * Audio worklet that resamples the microphone to 16 kHz 16-bit mono PCM and
 * posts 50 ms chunks with their peak level. It is inlined (loaded from a Blob
 * URL) so it needs no separate build entry.
 */
const WORKLET_SOURCE = `
class Capture16k extends AudioWorkletProcessor {
	constructor() {
		super();
		this.ratio = sampleRate / 16000;
		this.pos = 0;
		this.out = new Int16Array(800);
		this.n = 0;
		this.peak = 0;
	}
	process(inputs) {
		const ch = inputs[0] && inputs[0][0];
		if (!ch) return true;
		while (this.pos < ch.length) {
			const i = Math.floor(this.pos), f = this.pos - i;
			const a = ch[i], b = i + 1 < ch.length ? ch[i + 1] : a;
			const s = Math.max(-1, Math.min(1, a + (b - a) * f));
			this.peak = Math.max(this.peak, Math.abs(s));
			this.out[this.n++] = Math.round(s * 0x7fff);
			if (this.n === this.out.length) {
				this.port.postMessage({ pcm: this.out.buffer, level: this.peak }, [this.out.buffer]);
				this.out = new Int16Array(800);
				this.n = 0;
				this.peak = 0;
			}
			this.pos += this.ratio;
		}
		this.pos -= ch.length;
		return true;
	}
}
registerProcessor('capture-16k', Capture16k);
`;

export interface MicCapture {
	stop: () => void;
}

/** Asks for the microphone with echo cancellation and noise suppression on. */
export function requestMicrophone(): Promise<MediaStream> {
	return navigator.mediaDevices.getUserMedia({
		audio: {
			channelCount: 1,
			echoCancellation: true,
			noiseSuppression: true,
			autoGainControl: true
		}
	});
}

/** Streams the microphone as 16 kHz PCM chunks until stop is called. */
export async function startMicCapture(
	context: AudioContext,
	stream: MediaStream,
	onChunk: (pcm: ArrayBuffer, level: number) => void
): Promise<MicCapture> {
	const url = URL.createObjectURL(new Blob([WORKLET_SOURCE], { type: 'application/javascript' }));
	try {
		await context.audioWorklet.addModule(url);
	} finally {
		URL.revokeObjectURL(url);
	}
	const source = context.createMediaStreamSource(stream);
	const node = new AudioWorkletNode(context, 'capture-16k');
	node.port.onmessage = ({ data }: MessageEvent<{ pcm: ArrayBuffer; level: number }>) =>
		onChunk(data.pcm, data.level);
	source.connect(node);
	return {
		stop: () => {
			node.port.onmessage = null;
			source.disconnect();
			node.disconnect();
		}
	};
}
