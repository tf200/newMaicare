/** 16-bit PCM samples to floats in [-1, 1) for Web Audio. */
export function int16ToFloat32(pcm: Int16Array): Float32Array<ArrayBuffer> {
	const out = new Float32Array(pcm.length);
	for (let i = 0; i < pcm.length; i++) out[i] = pcm[i] / 32768;
	return out;
}
