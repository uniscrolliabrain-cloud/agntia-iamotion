import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  listMotionTemplates, motionTemplateCatalog, MOTION_TEMPLATE_CATALOG_VERSION, contrastRatio,
  compileMotionIntent, compileTemplateScene, sampleTemplateScene, rasterizeTemplateFrame,
  renderTemplateFramePng, renderTemplateFrameSvg, implementedEffects,
  buildMotionPackageManifest, createGrantedMotionHost, createIAMotionCapabilityPackage,
} from '../../dist/index.js';

const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const ctx = (key = 'claim-a') => ({ tenantId: 'tenant-a', actorId: 'actor-a', idempotencyKey: key, signal: new AbortController().signal });
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const requiredTemplateIds = ['logo-vivo', 'intro-reel', 'nombre-neon', 'texto-cristal', 'icono-respira', 'transicion', 'portada', 'objeto-salto-estela', 'fondo-ambiental'];
const templateGrants = [
  { tenantId: 'tenant-a', actorId: 'actor-a', capabilityId: 'motion.templates.list', templateId: '*', revision: MOTION_TEMPLATE_CATALOG_VERSION },
  { tenantId: 'tenant-a', actorId: 'actor-a', capabilityId: 'motion.templates.preview', templateId: 'logo-vivo', revision: MOTION_TEMPLATE_CATALOG_VERSION },
  { tenantId: 'tenant-a', actorId: 'actor-a', capabilityId: 'motion.templates.render', templateId: 'logo-vivo', revision: MOTION_TEMPLATE_CATALOG_VERSION },
];

test('template catalog is versioned, machine readable and covers requested plus existing families', () => {
  const templates = listMotionTemplates();
  assert.equal(MOTION_TEMPLATE_CATALOG_VERSION, '1');
  assert.equal(motionTemplateCatalog.schemaVersion, 1);
  assert.equal(new Set(templates.map((t) => t.id)).size, templates.length);
  assert.ok(templates.length >= 15, `expected many templates, got ${templates.length}`);
  for (const id of requiredTemplateIds) assert.ok(templates.some((t) => t.id === id), `missing template ${id}`);
  assert.ok(templates.some((t) => t.id === 'flujo-particulas'));
  assert.ok(templates.some((t) => t.id === 'campo-atraccion'));
  const manifestIds = new Set(buildMotionPackageManifest().capabilities.map((c) => c.id));
  const effectIds = new Set(implementedEffects.map((effect) => effect.id));
  for (const template of templates) {
    assert.ok(template.name.length > 2 && template.description.length > 20, template.id);
    assert.ok(template.examples.length >= 2, template.id);
    assert.ok(template.operations.every((op) => manifestIds.has(op)), `${template.id} references unknown operation`);
    assert.ok(template.allowedEffects.length >= 1 && template.allowedEffects.every((id) => effectIds.has(id)), template.id);
    assert.ok(template.effects.every((step) => effectIds.has(step.id) && template.allowedEffects.includes(step.id)), template.id);
    assert.ok(contrastRatio(template.palette.primary, template.palette.background) >= 3, template.id);
    for (const param of template.params) {
      assert.ok(param.label && param.description, `${template.id}.${param.id}`);
      if (param.type === 'number' || param.type === 'integer') assert.ok(param.default >= param.min && param.default <= param.max && param.min < param.max, `${template.id}.${param.id}`);
      if (param.type === 'enum') assert.ok(param.values.includes(param.default));
      if (param.type === 'string') assert.ok(param.default.length <= param.maxLength);
    }
  }
  // All nine implemented effects are used by default somewhere in the catalog.
  const used = new Set(templates.flatMap((template) => template.effects.map((step) => step.id)));
  for (const effect of implementedEffects) assert.ok(used.has(effect.id), `${effect.id} not used by any default template`);
});

test('intent contract validates against template limits with clear correctable errors', () => {
  const ok = compileMotionIntent({ templateId: 'logo-vivo', text: '  Mi   Marca ', format: 'png' });
  assert.equal(ok.ok, true);
  assert.equal(ok.resolved.text, 'Mi Marca');
  assert.equal(ok.resolved.speed, 1);
  assert.equal(ok.resolved.intensity, 0.6);
  assert.equal(ok.resolved.durationMs, 3000);
  assert.equal(ok.resolved.params.pulse, 0.35);
  assert.equal(ok.resolved.effectsSource, 'template');
  assert.equal(ok.resolved.effects[0].id, 'FX-183');

  const cases = [
    [{ templateId: 'no-existe', format: 'png' }, 'IAMOTION_TEMPLATE_UNKNOWN'],
    [{ templateId: 'logo-vivo', format: 'png' }, 'IAMOTION_INTENT_TEXT_REQUIRED'],
    [{ templateId: 'logo-vivo', text: 'X'.repeat(33), format: 'png' }, 'IAMOTION_INTENT_TEXT_TOO_LONG'],
    [{ templateId: 'logo-vivo', text: 'Marca', format: 'png', colors: { primary: 'red' } }, 'IAMOTION_INTENT_COLOR_INVALID'],
    [{ templateId: 'logo-vivo', text: 'Marca', format: 'png', colors: { primary: '#101010' } }, 'IAMOTION_INTENT_COLOR_CONTRAST'],
    [{ templateId: 'logo-vivo', text: 'Marca', format: 'png', speed: 9 }, 'IAMOTION_INTENT_SPEED_OUT_OF_RANGE'],
    [{ templateId: 'logo-vivo', text: 'Marca', format: 'png', intensity: 1.5 }, 'IAMOTION_INTENT_INTENSITY_OUT_OF_RANGE'],
    [{ templateId: 'logo-vivo', text: 'Marca', format: 'gif' }, 'IAMOTION_INTENT_FORMAT_UNSUPPORTED'],
    [{ templateId: 'logo-vivo', text: 'Marca', format: 'png', durationMs: 100 }, 'IAMOTION_INTENT_DURATION_OUT_OF_RANGE'],
    [{ templateId: 'logo-vivo', text: 'Marca', format: 'png', params: { nope: 1 } }, 'IAMOTION_INTENT_PARAM_UNKNOWN'],
    [{ templateId: 'logo-vivo', text: 'Marca', format: 'png', params: { pulse: 2 } }, 'IAMOTION_INTENT_PARAM_OUT_OF_RANGE'],
    [{ templateId: 'logo-vivo', text: 'Marca', format: 'png', params: { pulse: 'fuerte' } }, 'IAMOTION_INTENT_PARAM_INVALID'],
    [{ templateId: 'portada', text: 'Titular', format: 'png', params: { kicker: 'X'.repeat(25) } }, 'IAMOTION_INTENT_PARAM_TOO_LONG'],
    [{ templateId: 'logo-vivo', text: 'Marca', format: 'png', effects: [{ id: 'FX-999' }] }, 'IAMOTION_INTENT_EFFECT_INVALID'],
    [{ templateId: 'tercio-inferior', text: 'Nombre', format: 'png', effects: [{ id: 'FX-200' }] }, 'IAMOTION_INTENT_EFFECT_UNSUPPORTED'],
    [{ templateId: 'logo-vivo', text: 'Marca', format: 'png', extra: true }, 'IAMOTION_INTENT_INVALID'],
  ];
  for (const [input, code] of cases) {
    const result = compileMotionIntent(input);
    assert.equal(result.ok, false, `${JSON.stringify(input)} should fail`);
    assert.equal(result.error.code, code, `${JSON.stringify(input)} -> ${result.error.code}`);
    assert.ok(result.error.field.length > 0 && result.error.expected.length > 0 && result.error.hint.length > 0);
  }
  // Colours are normalised to lowercase and validated with the adaptive panel contrast rule.
  const colours = compileMotionIntent({ templateId: 'logo-vivo', text: 'Marca', format: 'png', colors: { primary: '#FFF7E8', accent: '#FFCC55' } });
  assert.equal(colours.ok, true);
  assert.equal(colours.resolved.paletteHex.primary, '#fff7e8');
  assert.equal(colours.resolved.paletteHex.accent, '#ffcc55');
  const panel = compileMotionIntent({ templateId: 'tercio-inferior', text: 'Ana', format: 'png', colors: { secondary: '#f2f2f2', primary: '#f4ead8' } });
  assert.equal(panel.ok, false);
  assert.equal(panel.error.code, 'IAMOTION_INTENT_COLOR_CONTRAST');
  // Explicit effects are validated, bounded and become the resolved chain.
  const custom = compileMotionIntent({ templateId: 'logo-vivo', text: 'Marca', format: 'png', effects: [{ id: 'FX-183' }, { id: 'FX-194' }] });
  assert.equal(custom.ok, true);
  assert.equal(custom.resolved.effectsSource, 'intent');
  assert.deepEqual(custom.resolved.effects.map((step) => step.id), ['FX-183', 'FX-194']);
});

test('scene engine is deterministic, bounded and responds to speed and time', () => {
  for (const template of listMotionTemplates()) {
    const compiled = compileMotionIntent({ templateId: template.id, text: 'Prueba', format: 'png' });
    assert.equal(compiled.ok, true, template.id);
    const scene = compileTemplateScene(compiled.resolved);
    const first = sampleTemplateScene(scene, 0);
    const mid = sampleTemplateScene(scene, Math.round(scene.durationMs * 0.5));
    const end = sampleTemplateScene(scene, scene.durationMs);
    assert.deepEqual(mid, sampleTemplateScene(scene, Math.round(scene.durationMs * 0.5)));
    assert.equal(first.progress, 0);
    assert.equal(end.progress, 1);
    assert.ok(end.elements.length >= 1, template.id);
    for (const frame of [first, mid, end]) {
      for (const element of frame.elements) {
        for (const value of Object.values(element)) {
          if (typeof value === 'number') assert.ok(Number.isFinite(value), `${template.id} non-finite element`);
        }
      }
    }
  }
  const slow = compileMotionIntent({ templateId: 'logo-vivo', text: 'Marca', format: 'png', speed: 1 });
  const fast = compileMotionIntent({ templateId: 'logo-vivo', text: 'Marca', format: 'png', speed: 2 });
  assert.ok(slow.ok && fast.ok);
  const slowScene = compileTemplateScene(slow.resolved);
  const fastScene = compileTemplateScene(fast.resolved);
  assert.ok(sampleTemplateScene(fastScene, 1500).progress > sampleTemplateScene(slowScene, 1500).progress);
  assert.equal(sampleTemplateScene(fastScene, 1500).progress, 1);
  assert.throws(() => sampleTemplateScene(slowScene, -1), /IAMOTION_TEMPLATE_TIME_INVALID/);
  assert.throws(() => sampleTemplateScene(slowScene, Number.NaN), /IAMOTION_TEMPLATE_TIME_INVALID/);
});

test('real template rendering outputs deterministic PNG and sanitized SVG for every template', () => {
  for (const template of listMotionTemplates()) {
    const compiled = compileMotionIntent({ templateId: template.id, ...(template.text.required ? { text: template.text.default } : {}), format: 'png' });
    assert.equal(compiled.ok, true, template.id);
    const scene = compileTemplateScene(compiled.resolved);
    const sampled = sampleTemplateScene(scene, scene.durationMs);
    const png = renderTemplateFramePng(scene, sampled, 64, 48, { effects: scene.effects });
    const pngAgain = renderTemplateFramePng(scene, sampled, 64, 48, { effects: scene.effects });
    assert.deepEqual(Buffer.from(png.png.subarray(0, 8)), PNG_MAGIC, template.id);
    assert.deepEqual(png.png, pngAgain.png, `${template.id} PNG not deterministic`);
    assert.equal(png.effectsApplied.length, scene.effectsSource === 'none' ? 0 : (scene.effects.filter((step) => step.enabled && step.intensity > 0).length));
    const svg = renderTemplateFrameSvg(scene, sampled, scene.durationMs, { width: 64, height: 48 });
    const svgAgain = renderTemplateFrameSvg(scene, sampled, scene.durationMs, { width: 64, height: 48 });
    assert.deepEqual(svg, svgAgain, `${template.id} SVG not deterministic`);
    const text = Buffer.from(svg).toString('utf8');
    assert.match(text, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="64" height="48"/);
    assert.ok(!/<script|<foreignObject|href="http/i.test(text), `${template.id} SVG not sanitized`);
    assert.ok(text.includes(`iamotion-template ${template.id}`));
    const transparent = rasterizeTemplateFrame(scene, sampled, 64, 48, { transparent: true });
    assert.equal(transparent.rgba.length, 64 * 48 * 4, template.id);
  }
  // Moving frames differ from start frames for an animated template, and effects change pixels.
  const compiled = compileMotionIntent({ templateId: 'logo-vivo', text: 'Marca', format: 'png' });
  assert.equal(compiled.ok, true);
  const scene = compileTemplateScene(compiled.resolved);
  const start = sampleTemplateScene(scene, 0);
  const end = sampleTemplateScene(scene, scene.durationMs);
  assert.equal(rasterizeTemplateFrame(scene, end, 64, 48, { transparent: true }).rgba[3], 0, 'transparent PNG keeps the corner clear');
  const accent = compileMotionIntent({ templateId: 'portada', text: 'Niño Árbol 42', format: 'png' });
  assert.equal(accent.ok, true);
  const accentScene = compileTemplateScene(accent.resolved);
  const accentSampled = sampleTemplateScene(accentScene, accentScene.durationMs);
  const accentSvg = Buffer.from(renderTemplateFrameSvg(accentScene, accentSampled, accentScene.durationMs)).toString('utf8');
  assert.ok(accentSvg.includes('Niño Árbol 42'));
  assert.deepEqual(Buffer.from(renderTemplateFramePng(accentScene, accentSampled, 64, 48, { effects: accentScene.effects }).png.subarray(0, 8)), PNG_MAGIC);
  const startPng = renderTemplateFramePng(scene, start, 96, 54, { effects: scene.effects });
  const endPng = renderTemplateFramePng(scene, end, 96, 54, { effects: scene.effects });
  const plainPng = renderTemplateFramePng(scene, end, 96, 54, { effects: [] });
  assert.notEqual(sha(startPng.png), sha(endPng.png));
  assert.notEqual(sha(endPng.png), sha(plainPng.png));
  assert.deepEqual(plainPng.effectsApplied, []);
  // Every implemented effect can be applied to a template preview frame.
  for (const effect of implementedEffects) {
    const intent = compileMotionIntent({ templateId: 'logo-vivo', text: 'Marca', format: 'png', effects: [{ id: effect.id }] });
    assert.equal(intent.ok, true, effect.id);
    const fxScene = compileTemplateScene(intent.resolved);
    const fxPng = renderTemplateFramePng(fxScene, sampleTemplateScene(fxScene, fxScene.durationMs), 48, 36, { effects: fxScene.effects });
    assert.deepEqual(fxPng.effectsApplied, [effect.id]);
    assert.deepEqual(Buffer.from(fxPng.png.subarray(0, 8)), PNG_MAGIC);
  }
});

test('template operations are governed by explicit grants, idempotency and effect receipts', async () => {
  const manifest = buildMotionPackageManifest();
  assert.deepEqual(manifest.capabilities.find((c) => c.id === 'motion.templates.list').sideEffects,
    [{ kind: 'read', target: 'template-catalog', reversible: true }]);
  assert.deepEqual(manifest.capabilities.find((c) => c.id === 'motion.templates.preview').sideEffects,
    [{ kind: 'read', target: 'template-catalog', reversible: true }]);
  assert.deepEqual(manifest.capabilities.find((c) => c.id === 'motion.templates.render').sideEffects,
    [{ kind: 'write', target: 'render-job-queue', reversible: false }]);

  const dispatched = [];
  const render = {
    inspect: async () => undefined,
    dispatch: async () => ({ jobId: 'job-export-1' }),
    inspectTemplate: async () => ({
      capabilities: { renderer: 'fixture-renderer', formats: new Set(['png', 'svg']), alphaFormats: new Set(['png', 'svg']), maxPixels: 1000000, maxBytes: 1000000, maxDimension: 2048 },
      currentRevision: 1,
    }),
    dispatchTemplate: async (_c, payload) => { dispatched.push(payload); return { jobId: 'job-template-1' }; },
  };
  const host = createGrantedMotionHost({ templates: templateGrants }, { render });
  const pkg = createIAMotionCapabilityPackage(host);

  const list = await pkg.executors['motion.templates.list']({}, ctx());
  assert.equal(list.outcome, 'confirmed');
  assert.equal(list.output.catalogVersion, '1');
  assert.ok(list.output.templates.length >= 15);
  assert.equal(list.output.receipt.capabilityId, 'motion.templates.list');
  assert.deepEqual(list.output.receipt.effect, { kind: 'read', target: 'template-catalog', reversible: true });
  assert.match(list.output.receipt.inputSha256, /^[a-f0-9]{64}$/);
  assert.match(list.output.receipt.outputSha256, /^[a-f0-9]{64}$/);
  assert.match(list.output.receipt.idempotencyKeySha256, /^[a-f0-9]{64}$/);
  assert.deepEqual(list, await pkg.executors['motion.templates.list']({}, ctx()));

  await assert.rejects(pkg.executors['motion.templates.list']({ extra: 1 }, ctx()));
  await assert.rejects(pkg.executors['motion.templates.list']({}, { ...ctx(), actorId: ' ' }), /IAMOTION_PRINCIPAL_REQUIRED/);
  await assert.rejects(pkg.executors['motion.templates.list']({}, { ...ctx(), actorId: 'other' }), /IAMOTION_TEMPLATE_DENIED/);
  await assert.rejects(pkg.executors['motion.templates.preview']({ intent: { templateId: 'intro-reel', text: 'Hola', format: 'png' }, samples: [{ timeMs: 0 }] }, ctx()),
    /IAMOTION_TEMPLATE_DENIED/);

  const previewInput = { intent: { templateId: 'logo-vivo', text: 'Marca', format: 'png' }, samples: [{ timeMs: 0 }, { timeMs: 1500 }, { timeMs: 3000 }], format: 'png', width: 64, height: 36 };
  const preview = await pkg.executors['motion.templates.preview'](previewInput, ctx());
  assert.equal(preview.outcome, 'confirmed');
  assert.equal(preview.output.format, 'png');
  assert.equal(preview.output.width, 64);
  assert.equal(preview.output.height, 36);
  assert.equal(preview.output.samples.length, 3);
  assert.equal(preview.output.effects[0].id, 'FX-183');
  assert.equal(preview.output.effectsSource, 'template');
  for (const sample of preview.output.samples) {
    assert.equal(sample.image.mime, 'image/png');
    const bytes = Buffer.from(sample.image.base64, 'base64');
    assert.deepEqual(bytes.subarray(0, 8), PNG_MAGIC);
    assert.equal(sha(bytes), sample.image.sha256);
    assert.equal(bytes.length, sample.image.bytes);
  }
  assert.deepEqual(preview, await pkg.executors['motion.templates.preview'](previewInput, ctx()));
  assert.deepEqual(preview.output.receipt.effect, { kind: 'read', target: 'template-catalog', reversible: true });
  const customPreview = await pkg.executors['motion.templates.preview']({ ...previewInput, intent: { ...previewInput.intent, effects: [{ id: 'FX-200', palette: 'iron', intensity: 0.6 }] } }, ctx('claim-b'));
  assert.equal(customPreview.output.effectsSource, 'intent');
  assert.equal(customPreview.output.effects[0].id, 'FX-200');
  assert.notEqual(customPreview.output.samples[2].image.sha256, preview.output.samples[2].image.sha256);
  const asJson = await pkg.executors['motion.templates.preview']({ ...previewInput, format: 'json' }, ctx('claim-c'));
  assert.equal(asJson.output.format, 'json');
  assert.equal(asJson.output.samples[1].elements.length > 0, true);
  assert.equal(asJson.output.samples[1].image, undefined);

  await assert.rejects(pkg.executors['motion.templates.preview']({ ...previewInput, samples: Array.from({ length: 5 }, (_, i) => ({ timeMs: i * 100 })) }, ctx()),
    /IAMOTION_PREVIEW_IMAGE_BUDGET/);
  await assert.rejects(pkg.executors['motion.templates.preview']({ ...previewInput, width: 512, height: 512 }, ctx()), /IAMOTION_PREVIEW_IMAGE_BUDGET/);
  await assert.rejects(pkg.executors['motion.templates.preview']({ ...previewInput, width: 8 }, ctx()), /IAMOTION_TEMPLATE_PREVIEW_INVALID/);
  await assert.rejects(pkg.executors['motion.templates.preview']({ ...previewInput, intent: { templateId: 'logo-vivo', text: 'Marca', format: 'png', speed: 99 } }, ctx()),
    /IAMOTION_INTENT_SPEED_OUT_OF_RANGE/);

  // Revocation between start and final check fails closed.
  const granted = host;
  let checks = 0;
  const revoked = createIAMotionCapabilityPackage({ ...granted, templates: { authorize: async () => ++checks === 1 } });
  await assert.rejects(revoked.executors['motion.templates.preview'](previewInput, ctx()), /IAMOTION_TEMPLATE_REVOKED/);

  // Render: real composed PNG accepted with write receipt; svg skips template default effects explicitly.
  const pngRender = await pkg.executors['motion.templates.render']({ intent: { templateId: 'logo-vivo', text: 'Marca', format: 'png' }, width: 96, height: 54, atTimeMs: 3000 }, ctx('render-1'));
  assert.equal(pngRender.outcome, 'accepted');
  assert.equal(pngRender.externalRef, 'job-template-1');
  assert.equal(pngRender.output.status, 'requested');
  assert.deepEqual(pngRender.output.effects, ['FX-183']);
  assert.equal(pngRender.output.effectsSkipped, false);
  assert.deepEqual(pngRender.output.receipt.effect, { kind: 'write', target: 'render-job-queue', reversible: false });
  assert.equal(dispatched.length, 1);
  assert.equal(dispatched[0].options.format, 'png');
  assert.equal(dispatched[0].options.applyEffects, true);
  assert.equal(dispatched[0].options.width, 96);
  assert.equal(dispatched[0].options.atTimeMs, 3000);

  const svgRender = await pkg.executors['motion.templates.render']({ intent: { templateId: 'logo-vivo', text: 'Marca', format: 'svg' }, width: 320, height: 180 }, ctx('render-2'));
  assert.equal(svgRender.outcome, 'accepted');
  assert.deepEqual(svgRender.output.effects, []);
  assert.equal(svgRender.output.effectsSkipped, true);
  assert.equal(dispatched[1].options.format, 'svg');
  assert.equal(dispatched[1].options.applyEffects, false);
  await assert.rejects(pkg.executors['motion.templates.render']({ intent: { templateId: 'logo-vivo', text: 'Marca', format: 'svg', effects: [{ id: 'FX-183' }] } }, ctx('render-3')),
    /IAMOTION_RENDER_REJECTED_EFFECTS_REQUIRE_PNG/);

  for (const format of ['mp4', 'webm', 'webp']) {
    await assert.rejects(pkg.executors['motion.templates.render']({ intent: { templateId: 'logo-vivo', text: 'Marca', format } }, ctx(`render-${format}`)),
      /IAMOTION_RENDER_REJECTED_EXPORT_FORMAT_UNSUPPORTED/);
  }
  assert.equal(dispatched.length, 2);
  await assert.rejects(pkg.executors['motion.templates.render']({ intent: { templateId: 'logo-vivo', text: 'Marca', format: 'png' }, width: 2000, height: 2000 }, ctx('render-big')),
    /IAMOTION_RENDER_REJECTED_EXPORT_BUDGET_EXCEEDED/);

  // No ports: fail closed, never silent.
  const bareHost = {
    resolveAsset: async () => undefined, current: async () => true,
    resolveVisual: async () => undefined, currentVisual: async () => true,
  };
  const bare = createIAMotionCapabilityPackage(bareHost);
  await assert.rejects(bare.executors['motion.templates.list']({}, ctx()), /IAMOTION_TEMPLATE_PORT_UNAVAILABLE/);
  await assert.rejects(bare.executors['motion.templates.preview'](previewInput, ctx()), /IAMOTION_TEMPLATE_PORT_UNAVAILABLE/);
  const noRender = createIAMotionCapabilityPackage(createGrantedMotionHost({ templates: templateGrants }));
  await assert.rejects(noRender.executors['motion.templates.render']({ intent: { templateId: 'logo-vivo', text: 'Marca', format: 'png' } }, ctx('render-4')),
    /IAMOTION_RENDER_PORT_UNAVAILABLE/);
});
