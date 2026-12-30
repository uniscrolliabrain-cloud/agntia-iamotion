import test from 'node:test';
import assert from 'node:assert/strict';
import { applyEffectChain, implementedEffects, EffectChainSchema } from '../../dist/index.js';

function gradientImage(width, height) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      rgba[index] = Math.round(255 * x / (width - 1));
      rgba[index + 1] = Math.round(255 * y / (height - 1));
      rgba[index + 2] = (x * 17 + y * 31) % 256;
      rgba[index + 3] = 255 - (x % 3 === 0 ? 20 : 0);
    }
  }
  return { width, height, rgba };
}

test('effect chain implements the declared post-production subset deterministically', () => {
  assert.equal(implementedEffects.length, 9);
  assert.equal(new Set(implementedEffects.map((effect) => effect.id)).size, implementedEffects.length);
  const source = gradientImage(24, 16);
  const snapshot = new Uint8ClampedArray(source.rgba);
  for (const effect of implementedEffects) {
    const result = applyEffectChain(source, { schemaVersion: 1, steps: [{ id: effect.id }] });
    assert.deepEqual(source.rgba, snapshot, `${effect.id} mutated the input`);
    assert.equal(result.width, 24);
    assert.equal(result.height, 16);
    assert.notDeepEqual(result.rgba, source.rgba, `${effect.id} had no visible effect`);
    const again = applyEffectChain(source, { schemaVersion: 1, steps: [{ id: effect.id }] });
    assert.deepEqual(result.rgba, again.rgba, `${effect.id} is not deterministic`);
    // Alpha values must remain within range.
    for (let i = 3; i < result.rgba.length; i += 4) assert.ok(result.rgba[i] >= 0 && result.rgba[i] <= 255);
  }
});

test('effect chain composes steps, honors enabled/intensity and validates params strictly', () => {
  const source = gradientImage(20, 12);
  const chain = { schemaVersion: 1, steps: [
    { id: 'FX-182', distance: 4, angleDeg: 0, intensity: 0.8 },
    { id: 'FX-183', seed: 7, size: 2, intensity: 0.4 },
    { id: 'FX-194', dark: [0, 0, 0], light: [255, 255, 255], contrast: 1.2 },
    { id: 'FX-200', palette: 'iron' },
  ] };
  const result = applyEffectChain(source, chain);
  const repeated = applyEffectChain(source, chain);
  assert.deepEqual(result.rgba, repeated.rgba);
  const disabled = applyEffectChain(source, { schemaVersion: 1, steps: [{ id: 'FX-182', enabled: false, distance: 64 }] });
  assert.deepEqual(disabled.rgba, source.rgba);
  const zero = applyEffectChain(source, { schemaVersion: 1, steps: [{ id: 'FX-183', intensity: 0 }] });
  assert.deepEqual(zero.rgba, source.rgba);
  const grainOne = applyEffectChain(source, { schemaVersion: 1, steps: [{ id: 'FX-183', seed: 1 }] });
  const grainTwo = applyEffectChain(source, { schemaVersion: 1, steps: [{ id: 'FX-183', seed: 2 }] });
  assert.notDeepEqual(grainOne.rgba, grainTwo.rgba);
  assert.throws(() => applyEffectChain(source, { schemaVersion: 1, steps: [{ id: 'FX-999' }] }));
  assert.throws(() => applyEffectChain(source, { schemaVersion: 1, steps: [{ id: 'FX-192', levels: 99 }] }));
  assert.throws(() => applyEffectChain(source, { schemaVersion: 1, steps: [{ id: 'FX-183', extra: true }] }));
  assert.throws(() => applyEffectChain(source, { schemaVersion: 1, steps: [] }));
  assert.throws(() => applyEffectChain(source, { schemaVersion: 2, steps: [{ id: 'FX-183' }] }));
  assert.throws(() => applyEffectChain({ width: 2, height: 2, rgba: new Uint8ClampedArray(3) },
    { schemaVersion: 1, steps: [{ id: 'FX-183' }] }), /IAMOTION_EFFECT_IMAGE_INVALID/);
  assert.ok(EffectChainSchema.safeParse({ schemaVersion: 1, steps: Array.from({ length: 16 }, () => ({ id: 'FX-183' })) }).success);
  assert.equal(EffectChainSchema.safeParse({ schemaVersion: 1, steps: Array.from({ length: 17 }, () => ({ id: 'FX-183' })) }).success, false);
});
