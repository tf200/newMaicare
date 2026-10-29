import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { int16ToFloat32 } from './pcm';

describe('pcm', () => {
	test('converts 16-bit samples to floats', () => {
		assert.deepEqual([...int16ToFloat32(Int16Array.from([0, 16384, -32768]))], [0, 0.5, -1]);
	});
});
