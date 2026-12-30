// Panel IAMotion · vista local sintética. Persona y Agente Code trabajan sobre el mismo plan versionado.
import cardList from '../../../library/catalog/semantic.json';
import assetList from '../../../library/catalog/assets.json';
import { createMotionDocumentStore } from '../../../src/sdk/motion-document.ts';
import { capabilityRegistry } from '../../../src/sdk/capability-registry.ts';
import { capabilityNames } from '../../../src/contracts.ts';
import { integrationStatus } from '../../../src/integration/host.ts';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === undefined || child === null || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}
const norm = (value) => String(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const clip = (value, max) => (value.length > max ? value.slice(0, max - 1) + '…' : value);
const yesNo = (value) => (value ? 'sí' : 'no');

const COLLECTIONS = { 'launcher-v3': 'Launcher', 'mi-empresa-v1': 'Mi Empresa', 'automation-nodes': 'Nodos de automatización', formation: 'Formación' };
const cardLayerById = new Map(cardList.map((card) => ['card-' + card.id, card]));
const LAYER_COPY = {
  header: { label: 'Cabecera', kind: 'title', title: 'Actividad empresarial' },
  kpi: { label: 'KPI', kind: 'metric', value: '148', sub: 'operaciones' },
  detail: { label: 'Detalle', kind: 'detail', value: '32 activas' },
};
const PRIMITIVES = [
  { id: 'breathe', title: 'Respirar', words: ['respira', 'respirar', 'breathe'], group: 'Presencia', text: 'Escala muy leve, como una respiración.' },
  { id: 'float', title: 'Flotar', words: ['flota', 'flotar', 'float'], group: 'Presencia', text: 'Sube y baja unos píxeles, contenido.' },
  { id: 'drift', title: 'Derivar', words: ['deriva', 'derivar', 'drift'], group: 'Presencia', text: 'Desplazamiento lateral suave.' },
  { id: 'settle', title: 'Asentar', words: ['asienta', 'asentar', 'settle'], group: 'Presencia', text: 'Llega desde arriba y reposa.' },
  { id: 'focus', title: 'Enfocar', words: ['enfoca', 'enfocar', 'focus'], group: 'Cognición', text: 'Énfasis breve de escala.' },
  { id: 'orbit', title: 'Orbitar', words: ['orbita', 'orbitar', 'orbit'], group: 'Cognición', text: 'Giro contenido sobre su eje.' },
  { id: 'pulse', title: 'Pulso', words: ['pulso', 'pulsar', 'pulse'], group: 'Cognición', text: 'Latido de opacidad.' },
  { id: 'reveal', title: 'Revelar', words: ['revela', 'revelar', 'reveal'], group: 'Tipografía', text: 'Aparición con máscara.' },
  { id: 'cascade', title: 'Cascada', words: ['cascada', 'cascade'], group: 'Tipografía', text: 'Aparición escalonada.' },
  { id: 'fold', title: 'Plegar', words: ['pliega', 'plegar', 'fold'], group: 'Espacialidad', text: 'Giro en el eje X con perspectiva.' },
  { id: 'emerge', title: 'Emerge', words: ['emerge', 'emerger'], group: 'Espacialidad', text: 'Aparece desde atrás con opacidad.' },
  { id: 'dissolve', title: 'Disolver', words: ['disuelve', 'disolver', 'dissolve'], group: 'Transiciones', text: 'Pérdida de opacidad.' },
];
const CAPABILITY_TEXT = {
  'motion.status': 'Estado de integración',
  'motion.assets.read': 'Leer activos de la biblioteca',
  'motion.spec.propose': 'Proponer MotionSpec',
  'motion.preview.request': 'Pedir vista previa',
  'motion.render.request': 'Pedir render',
  'motion.jobs.read': 'Leer trabajos',
};
const FLAG_TEXT = {
  installed: 'Instalado en agente',
  connected: 'Conectado',
  productionEnabled: 'Producción activada',
  providerConfigured: 'Proveedor configurado',
  renderEnabled: 'Render activado',
};
const ENDPOINTS = [
  ['GET /v1/status', 'Estado de integración. Exige autoridad del host con motion.status.'],
  ['POST /v1/assets/resolve', 'Lee un activo de la biblioteca. Exige identidad y autoridad del host.'],
  ['POST /v1/visual-events', 'Eventos visuales con revisión e idempotencia. Exige motion.preview.request.'],
];
const PIPELINE = [
  ['Briefing', 'Tu encargo en la vista Encargo.', 'ok'],
  ['Propuesta MotionSpec', 'Capa y comportamiento propuestos.', 'ok'],
  ['Autorización de referencias', 'El host decide; aquí no hay red.', 'wait'],
  ['Compilación determinista', 'Plan validado con Zod y revisión CAS.', 'ok'],
  ['Vista previa', 'Reproductor local en el panel Vídeo.', 'ok'],
  ['Revisión', 'La persona acepta; no se sobrescribe.', 'wait'],
  ['Job de render', 'Worker no conectado en esta vista local.', 'wait'],
  ['Validación', 'Pendiente de motor y formatos.', 'wait'],
  ['Activo certificado', 'Sin certificar.', 'off'],
];
const SUGGESTIONS = ['Prepara una propuesta para la tarjeta de actividad', 'Añade Correo al plan', 'Propón animar el KPI con flotar', 'biblioteca'];

const store = createMotionDocumentStore({
  schemaVersion: 1, id: 'studio-demo', revision: 0,
  target: { previewId: 'iamotion-panel', componentId: 'synthetic-activity-card', sourceRevision: '0'.repeat(40) },
  composition: { kind: 'scene', spec: { version: 1, id: 'iamotion-scene', durationMs: 2400, layers: [
    { id: 'header', kind: 'surface', stage: 0, startMs: 0, durationMs: 600 },
    { id: 'kpi', kind: 'surface', stage: 1, startMs: 300, durationMs: 900 },
    { id: 'detail', kind: 'surface', stage: 2, startMs: 1000, durationMs: 1000 },
  ] } },
});

const state = {
  actor: 'humano', view: 'encargo', doc: store.snapshot(), lastActor: null,
  messages: [], pending: [], jobs: [], log: [],
  behavior: null, primitive: 'float', selectedLayer: 'kpi',
  libCollection: 'all', libQuery: '',
  dock: { open: true, tab: 'video', ratio: 0.4 }, dockDrag: null,
  time: 0, playing: false, raf: 0, proposalSeq: 0, jobSeq: 0,
};
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- utilidades de datos ---------- */
const layers = () => state.doc.composition.spec.layers;
const layerExists = (id) => layers().some((layer) => layer.id === id);
function layerLabel(id) {
  if (LAYER_COPY[id]) return LAYER_COPY[id].label;
  const card = cardLayerById.get(id);
  return card ? card.title : id;
}
function primitiveTitle(id) { return PRIMITIVES.find((item) => item.id === id)?.title ?? id; }
const STOP_WORDS = new Set(['capa', 'capas', 'con', 'por', 'para', 'del', 'las', 'los', 'que', 'una', 'uno', 'unos', 'unas', 'sobre', 'aplica', 'animar', 'anima', 'aplicar', 'haz', 'hacer', 'usar', 'usa', 'pon', 'poner', 'este', 'esta', 'todo', 'toda', 'mas', 'pero']);
function findLayerByToken(token) {
  const value = norm(token);
  return layers().find((layer) => layer.id === value || norm(layerLabel(layer.id)) === value || norm(layerLabel(layer.id)).startsWith(value + ' ') || layer.id.includes(value));
}
function layerTokenFrom(tokens) { return tokens.find((token) => token.length >= 3 && !STOP_WORDS.has(token) && findLayerByToken(token)); }
function findCard(query) {
  const q = norm(query).replace(/\s+(al|en)\s+el?\s+plan$/, '').trim();
  if (!q) return null;
  const exact = cardList.find((card) => norm(card.id) === q || norm(card.title) === q);
  if (exact) return exact;
  const terms = q.split(/\s+/).filter((term) => term.length > 2);
  let best = null, bestScore = 0;
  for (const card of cardList) {
    const title = norm(card.title);
    const haystack = norm([card.id, card.title, card.keywords.join(' '), card.description].join(' '));
    const score = terms.reduce((sum, term) => sum + (title.includes(term) ? 3 : 0) + (haystack.includes(term) ? 1 : 0), 0);
    if (score > bestScore) { bestScore = score; best = card; }
  }
  return bestScore > 0 ? best : null;
}
function friendlyError(error) {
  const message = error instanceof Error ? error.message : String(error);
  if (message === 'STALE_MOTION_REVISION') return 'La revisión cambió; el cambio caduca y no se sobrescribe.';
  if (message === 'LAYER_NOT_FOUND') return 'La capa ya no existe en el plan.';
  if (message === 'INVALID_AESTHETIC_INTERVAL') return 'Intervalo inválido: revisa el inicio y la duración.';
  if (message === 'NOTHING_TO_UNDO') return 'No hay nada que deshacer.';
  if (message === 'NOTHING_TO_REDO') return 'No hay nada que rehacer.';
  if (error && typeof error === 'object' && error.name === 'ZodError') return 'El plan no cumple el esquema: revisa los límites de las capas.';
  return message || 'No se pudo aplicar el cambio.';
}

/* ---------- terminal ---------- */
function stamp() { return new Date().toTimeString().slice(0, 8); }
function addLog(actor, text, tone = 'info') {
  state.log.push({ t: stamp(), actor, text, tone });
  if (state.log.length > 200) state.log.shift();
  renderLog();
}
function renderLog() {
  const list = $('#iam-log');
  list.replaceChildren(...state.log.map((entry) => h('li', { 'data-actor': entry.actor, 'data-tone': entry.tone },
    h('time', { text: entry.t }), h('span', { class: 'who', text: entry.actor === 'persona' ? 'persona' : 'agente' }), h('span', { class: 'say', text: entry.text }))));
  list.scrollTop = list.scrollHeight;
  const panel = $('#iam-panel-terminal');
  if (!panel.hidden) panel.scrollTop = panel.scrollHeight;
}

/* ---------- estado y contexto ---------- */
function renderContext() {
  const spec = state.doc.composition.spec;
  const chips = [
    `Revisión ${state.doc.revision}`,
    `${spec.layers.length} ${spec.layers.length === 1 ? 'capa' : 'capas'}`,
    `Comportamiento: ${state.behavior ? primitiveTitle(state.behavior.primitive) + ' → ' + layerLabel(state.behavior.target) : 'ninguno'}`,
    `Capa activa: ${layerLabel(state.selectedLayer)}`,
  ];
  $('#iam-context').replaceChildren(...chips.map((text) => h('span', { text })));
  $('#iam-open-terminal').setAttribute('aria-pressed', String(state.dock.open && state.dock.tab === 'terminal'));
  $('#iam-open-video').setAttribute('aria-pressed', String(state.dock.open && state.dock.tab === 'video'));
  const input = $('#iam-input');
  const narrow = window.matchMedia('(max-width: 480px)').matches;
  input.placeholder = state.actor === 'humano'
    ? (narrow ? 'Encargo o comando…' : 'Escribe un encargo o comando…')
    : (narrow ? 'Para Agente Code…' : 'Encargo para Agente Code…');
  $$('.iam-actor button').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.actor === state.actor)));
}

/* ---------- vista previa y línea de tiempo ---------- */
function renderStage() {
  const stage = $('#iam-stage');
  const spec = state.doc.composition.spec;
  stage.replaceChildren(h('span', { class: 'iam-stage-tag', text: 'Vista local' }));
  if (!spec.layers.length) { stage.append(h('p', { class: 'iam-stage-empty', text: 'Sin capas en el plan.' })); return; }
  for (const layer of spec.layers) {
    const copy = LAYER_COPY[layer.id];
    const card = cardLayerById.get(layer.id);
    const node = h('div', { class: 'iam-layer', 'data-layer': layer.id, 'data-kind': copy?.kind ?? 'asset' });
    if (copy?.kind === 'title') node.append(h('strong', { class: 'iam-title', text: copy.title }));
    else if (copy?.kind === 'metric') node.append(h('span', { class: 'iam-kpi', text: copy.value }), h('span', { class: 'iam-kpi-sub', text: copy.sub }));
    else if (copy?.kind === 'detail') node.append(h('span', { class: 'iam-detail', text: copy.value }));
    else node.append(h('span', { class: 'iam-asset-dot', 'aria-hidden': 'true' }), h('span', { class: 'iam-asset-title', text: card?.title ?? layer.id }), h('small', { class: 'iam-asset-meta', text: card ? COLLECTIONS[card.collection] ?? card.collection : 'capa sintética' }));
    stage.append(node);
  }
  syncStageTime();
}
function syncStageTime() {
  const spec = state.doc.composition.spec;
  const time = Math.min(state.time, spec.durationMs);
  for (const node of $$('.iam-layer', $('#iam-stage'))) {
    const layer = spec.layers.find((item) => item.id === node.dataset.layer);
    const active = Boolean(layer) && time >= layer.startMs && time < layer.startMs + layer.durationMs;
    node.dataset.active = String(active);
    if (state.behavior && state.behavior.target === node.dataset.layer) node.dataset.behavior = state.behavior.primitive;
    else delete node.dataset.behavior;
  }
  const seek = $('#iam-seek');
  seek.max = String(spec.durationMs);
  seek.value = String(time);
  $('#iam-time').textContent = `${String(time).padStart(4, '0')} / ${spec.durationMs} ms`;
}
function renderTimeline() {
  const spec = state.doc.composition.spec;
  const host = $('#iam-timeline');
  host.replaceChildren(...spec.layers.map((layer) => {
    const label = layerLabel(layer.id);
    const bar = h('button', {
      type: 'button', class: 'iam-tl-bar', 'aria-pressed': String(state.selectedLayer === layer.id),
      'aria-label': `${label}: de ${layer.startMs} a ${layer.startMs + layer.durationMs} milisegundos`,
      style: `left:${(100 * layer.startMs) / spec.durationMs}%;width:${Math.max(2, (100 * layer.durationMs) / spec.durationMs)}%`,
      text: label,
      onclick: () => { state.selectedLayer = layer.id; renderTimeline(); renderBehaviorView(); renderPlanView(); renderContext(); },
    });
    return h('div', { class: 'iam-tl-row' }, h('span', { class: 'iam-tl-label', text: label }), h('div', { class: 'iam-tl-rail' }, bar));
  }));
  syncStageTime();
}
function stopPlayback() { state.playing = false; cancelAnimationFrame(state.raf); state.raf = 0; renderPlayButton(); }
function renderPlayButton() {
  const button = $('#iam-play');
  button.setAttribute('aria-label', state.playing ? 'Pausar' : 'Reproducir');
  button.replaceChildren(...[h('svg', { viewBox: '0 0 24 24', width: '18', height: '18', 'aria-hidden': 'true' }, h('path', state.playing ? { d: 'M7 5h4v14H7zM13 5h4v14h-4z', fill: 'currentColor' } : { d: 'M8 5l11 7-11 7z', fill: 'currentColor' }))]);
}
function togglePlayback() {
  if (state.playing) { stopPlayback(); return; }
  const duration = state.doc.composition.spec.durationMs;
  if (reducedMotion.matches) { state.time = duration; syncStageTime(); addLog(state.actor === 'humano' ? 'persona' : 'agente', 'movimiento reducido: pose estática al final', 'info'); return; }
  if (state.time >= duration) state.time = 0;
  state.playing = true;
  const start = performance.now() - state.time;
  const tick = (now) => {
    if (!state.playing) return;
    state.time = Math.min(duration, Math.round(now - start));
    syncStageTime();
    if (state.time < duration) state.raf = requestAnimationFrame(tick);
    else { state.playing = false; state.raf = 0; renderPlayButton(); }
  };
  state.raf = requestAnimationFrame(tick);
  renderPlayButton();
}

/* ---------- encargo: mensajes, propuestas y decisiones ---------- */
function addMessage(from, text) { state.messages.push({ kind: 'say', from, text }); }
function answer(text) {
  addMessage('sistema', text);
  addLog(state.actor === 'humano' ? 'persona' : 'agente', clip(text, 120), 'ok');
  announce(text);
}
function announce(text) { $('#iam-announcer').textContent = text; }
function scrollThread() {
  if (state.view !== 'encargo') return;
  const main = $('#iam-main');
  main.scrollTo({ top: main.scrollHeight });
}
function renderThread() {
  const host = $('#iam-thread');
  const nodes = [];
  if (!state.messages.length && !state.pending.length) {
    nodes.push(h('div', { class: 'iam-welcome' },
      h('span', { class: 'iam-mark iam-mark-lg', 'aria-hidden': 'true' }),
      h('p', { class: 'iam-welcome-title', text: '¿Qué movemos hoy?' }),
      h('p', { class: 'iam-welcome-sub', text: 'Pide una propuesta, elige una capa o abre la biblioteca. Persona y Agente Code trabajan sobre el mismo plan versionado.' }),
      h('div', { class: 'iam-suggest' }, SUGGESTIONS.map((text) => h('button', { type: 'button', text, onclick: () => send(text) })))));
  }
  for (const item of state.messages) {
    if (item.kind === 'proposal') {
      const proposal = state.pending.find((entry) => entry.id === item.id);
      if (proposal) nodes.push(proposalCard(proposal));
      continue;
    }
    const from = item.from;
    const avatar = from === 'humano' ? 'P' : from === 'agente' ? 'A' : 'S';
    const name = from === 'humano' ? 'Persona' : from === 'agente' ? 'Agente Code' : 'Sistema';
    nodes.push(h('div', { class: 'iam-msg', 'data-from': from },
      h('span', { class: 'iam-msg-avatar', 'aria-hidden': 'true', text: avatar }),
      h('div', { class: 'iam-msg-body' }, h('span', { class: 'iam-msg-name', text: name }), h('div', { class: 'iam-msg-bubble', text: item.text }))));
  }
  host.replaceChildren(...nodes);
}
function proposalCard(proposal) {
  const statusText = { pending: 'esperando permiso', approved: 'aprobado', denied: 'denegado', expired: 'caducado', failed: 'sin efecto' }[proposal.status] ?? proposal.status;
  const card = h('article', { class: 'iam-approval', 'data-status': proposal.status },
    h('div', { class: 'iam-approval-band' },
      h('span', { class: 'iam-approval-ic', 'aria-hidden': 'true', text: 'A' }),
      h('span', { text: `Agente Code · ${statusText}` }),
      h('span', { class: 'iam-ref', text: proposal.id.toUpperCase() })),
    h('h3', { class: 'iam-approval-title', text: `Agente Code quiere ${proposal.title}.` }),
    h('p', { class: 'iam-approval-detail', text: proposal.detail }));
  if (proposal.rows?.length) {
    card.append(h('dl', { class: 'iam-rows' }, proposal.rows.map(([key, value]) => h('div', {}, h('dt', { text: key }), h('dd', { text: value })))));
  }
  if (proposal.status === 'pending') {
    card.append(h('div', { class: 'iam-approval-actions' },
      h('button', { type: 'button', class: 'iam-btn iam-btn-soft', text: 'Denegar', onclick: () => decideProposal(proposal, false) }),
      h('button', { type: 'button', class: 'iam-btn iam-btn-gold', text: `Permitir · ${proposal.short ?? 'aplicar'}`, onclick: () => decideProposal(proposal, true) })));
  } else if (proposal.resultText) {
    card.append(h('p', { class: 'iam-approval-result', text: proposal.resultText }));
  }
  return card;
}
function decideProposal(proposal, allow) {
  if (proposal.status !== 'pending') return;
  if (!allow) {
    proposal.status = 'denied';
    proposal.resultText = 'Denegada. El plan no cambia.';
    addLog('agente', `propuesta ${proposal.id} denegada`, 'bad');
    addMessage('sistema', 'Propuesta denegada. El plan no cambia.');
    refreshAfterDecision();
    return;
  }
  if (state.doc.revision !== proposal.baseRevision) {
    proposal.status = 'expired';
    proposal.resultText = 'La revisión del plan cambió. La propuesta caduca sin sobrescribir nada.';
    addLog('agente', `propuesta ${proposal.id} caducada: revisión ${state.doc.revision} ≠ ${proposal.baseRevision}`, 'bad');
    addMessage('sistema', `Propuesta caducada: el plan está en la revisión ${state.doc.revision} y la propuesta partía de la ${proposal.baseRevision}. No se sobrescribe; vuelve a pedirla.`);
    refreshAfterDecision();
    return;
  }
  try {
    proposal.apply();
    proposal.status = 'approved';
    proposal.resultText = proposal.done;
    addLog('agente', `propuesta ${proposal.id} aprobada · ${proposal.title}`, 'ok');
    addMessage('sistema', proposal.done);
    refreshAfterDecision();
  } catch (error) {
    proposal.status = 'failed';
    proposal.resultText = friendlyError(error);
    addLog('agente', `propuesta ${proposal.id} rechazada: ${friendlyError(error)}`, 'bad');
    addMessage('sistema', friendlyError(error));
    refreshAfterDecision();
  }
}
function refreshAfterDecision() {
  state.doc = store.snapshot();
  if (state.behavior && !layerExists(state.behavior.target)) state.behavior = null;
  if (!layerExists(state.selectedLayer)) state.selectedLayer = layers()[0]?.id ?? '';
  renderThread();
  afterChange();
  scrollThread();
}

/* ---------- cambios (directos de persona o propuestos por el agente) ---------- */
function commitEdits(edits) {
  state.doc = store.edit({ expectedRevision: state.doc.revision, edits });
  return state.doc;
}
function addCardLayer(card) {
  const id = 'card-' + card.id;
  if (layerExists(id)) throw new Error('Esa ficha ya está en el plan.');
  if (layers().length >= 12) throw new Error('El plan admite como máximo 12 capas.');
  const spec = state.doc.composition.spec;
  const durationMs = Math.min(900, spec.durationMs);
  const startMs = Math.max(0, Math.min((layers().length - 3) * 300, spec.durationMs - durationMs));
  commitEdits([{ op: 'add', layer: { id, kind: 'surface', stage: 1, startMs, durationMs } }]);
  state.selectedLayer = id;
}
function applyBehavior(primitiveId, targetId) {
  const primitive = PRIMITIVES.find((item) => item.id === primitiveId);
  if (!primitive) throw new Error('Primitiva desconocida.');
  if (!layerExists(targetId)) throw new Error('La capa destino no existe.');
  state.behavior = { primitive: primitive.id, target: targetId };
  state.selectedLayer = targetId;
  renderStage();
}
function requestChange({ title, short = 'aplicar', detail, rows, apply, done }) {
  const actorId = state.actor === 'humano' ? 'persona' : 'agente';
  if (state.actor === 'agente') {
    const proposal = { id: 'p' + (++state.proposalSeq), title, short, detail, rows, baseRevision: state.doc.revision, apply, done, status: 'pending' };
    state.pending.push(proposal);
    addLog('agente', `propuesta ${proposal.id}: ${title}`, 'info');
    addMessage('agente', detail);
    state.messages.push({ kind: 'proposal', id: proposal.id });
    renderThread();
    renderPlanView();
    scrollThread();
    announce(`Propuesta ${proposal.id} esperando permiso.`);
    return;
  }
  state.lastActor = 'Persona';
  try {
    apply();
    state.doc = store.snapshot();
    if (state.behavior && !layerExists(state.behavior.target)) state.behavior = null;
    if (!layerExists(state.selectedLayer)) state.selectedLayer = layers()[0]?.id ?? '';
    addLog('persona', `${title} · aplicado`, 'ok');
    addMessage('sistema', done);
    afterChange();
    renderThread();
    scrollThread();
    announce(done);
  } catch (error) {
    const message = friendlyError(error);
    addLog('persona', `${title} · ${message}`, 'bad');
    addMessage('sistema', message);
    renderThread();
    scrollThread();
    announce(message);
  }
}

/* ---------- vistas ---------- */
function setView(view) {
  state.view = view;
  for (const button of $$('.iam-nav button')) {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  for (const section of $$('.iam-view')) section.hidden = section.dataset.view !== view;
  if (view === 'biblioteca') renderLibrary();
  else if (view === 'plan') renderPlanView();
  else if (view === 'comportamientos') renderBehaviorView();
  else if (view === 'trabajos') renderJobs();
  else if (view === 'integracion') renderIntegration();
  $('#iam-main').scrollTo({ top: 0 });
  closeRail();
  renderContext();
}
function closeRail() {
  $('#iam-rail').removeAttribute('data-open');
  $('#iam-scrim').hidden = true;
  $('#iam-menu').setAttribute('aria-expanded', 'false');
}
function openRail() {
  $('#iam-rail').setAttribute('data-open', 'true');
  $('#iam-scrim').hidden = false;
  $('#iam-menu').setAttribute('aria-expanded', 'true');
}

/* Biblioteca */
function renderLibrary() {
  const kpis = $('#iam-lib-kpis');
  if (!kpis.childElementCount) {
    const extensions = assetList.reduce((acc, asset) => { acc[asset.extension] = (acc[asset.extension] ?? 0) + 1; return acc; }, {});
    const items = [
      [String(cardList.length), 'Fichas semánticas'],
      [String(assetList.length), 'Activos con hash'],
      [String(Object.keys(COLLECTIONS).length), 'Colecciones'],
      [String(assetList.filter((asset) => asset.status === 'pending-review').length), 'Derechos pendientes'],
    ];
    kpis.replaceChildren(...items.map(([value, label]) => h('div', {}, h('strong', { text: value }), h('span', { text: label }))));
    kpis.title = Object.entries(extensions).map(([ext, count]) => `${ext}: ${count}`).join(' · ');
    $('#iam-rail-lib').textContent = `${cardList.length} fichas · ${assetList.length} activos`;
  }
  const chips = $('#iam-lib-collections');
  const collections = [['all', 'Todas'], ...Object.entries(COLLECTIONS)];
  chips.replaceChildren(...collections.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(state.libCollection === id), text: `${label}${id === 'all' ? '' : ' · ' + cardList.filter((card) => card.collection === id).length}`, onclick: () => { state.libCollection = id; renderLibrary(); } })));
  const query = state.libQuery.trim().toLowerCase();
  const results = cardList.filter((card) => {
    if (state.libCollection !== 'all' && card.collection !== state.libCollection) return false;
    if (!query) return true;
    return `${card.id} ${card.title} ${card.slug} ${card.keywords.join(' ')} ${card.description}`.toLowerCase().includes(query);
  });
  const shown = results.slice(0, 40);
  $('#iam-lib-count').textContent = `${results.length} ${results.length === 1 ? 'ficha' : 'fichas'} · mostrando ${shown.length}`;
  const list = $('#iam-lib-list');
  if (!shown.length) { list.replaceChildren(h('p', { class: 'iam-empty', text: 'Sin resultados en la biblioteca local.' })); return; }
  list.replaceChildren(...shown.map((card) => {
    const id = 'card-' + card.id;
    const inPlan = layerExists(id);
    return h('article', { class: 'iam-row-card' },
      h('div', { class: 'iam-row-main' },
        h('strong', { text: card.title }),
        h('span', { class: 'iam-row-meta', text: `${COLLECTIONS[card.collection] ?? card.collection} · ${card.assetIds.length} activos · ${card.id}` }),
        h('div', { class: 'iam-row-tags' }, card.keywords.slice(0, 4).map((keyword) => h('span', { class: 'iam-tag', text: keyword })))),
      h('button', { type: 'button', class: 'iam-btn ' + (inPlan ? 'iam-btn-soft' : 'iam-btn-gold'), disabled: inPlan, text: inPlan ? 'En el plan' : 'Añadir al plan', onclick: () => requestChange({
        title: `añadir «${card.title}» al plan`, detail: `Añadiré la ficha «${card.title}» de la biblioteca como capa de la escena sintética.`,
        rows: [['Ficha', card.title], ['Colección', COLLECTIONS[card.collection] ?? card.collection], ['Activos', String(card.assetIds.length)], ['Revisión base', String(state.doc.revision)]],
        apply: () => { addCardLayer(card); },
        done: `Ficha «${card.title}» añadida como capa.`,
      }) }));
  }));
}

/* Plan */
function renderPlanView() {
  const spec = state.doc.composition.spec;
  $('#iam-rev').textContent = String(state.doc.revision);
  $('#iam-layer-count').textContent = String(spec.layers.length);
  $('#iam-target-id').textContent = state.doc.target.previewId;
  $('#iam-last').textContent = state.lastActor ? `Último cambio aplicado: ${state.lastActor}.` : 'Sin cambios aplicados desde la carga.';
  const rows = $('#iam-plan-rows');
  rows.replaceChildren(...spec.layers.map((layer) => {
    const label = layerLabel(layer.id);
    const start = h('input', { type: 'number', min: 0, max: spec.durationMs, step: 50, value: String(layer.startMs), 'aria-label': `Inicio de ${label} en milisegundos` });
    const duration = h('input', { type: 'number', min: 120, max: spec.durationMs, step: 50, value: String(layer.durationMs), 'aria-label': `Duración de ${label} en milisegundos` });
    const save = h('button', { type: 'button', class: 'iam-btn iam-btn-soft', text: 'Guardar', onclick: () => {
      const startMs = Number(start.value), durationMs = Number(duration.value);
      requestChange({
        title: `ajustar la capa ${label}`, detail: `Moveré «${label}» a ${startMs} ms y le daré ${durationMs} ms.`,
        rows: [['Capa', label], ['Inicio', `${startMs} ms`], ['Duración', `${durationMs} ms`], ['Revisión base', String(state.doc.revision)]],
        apply: () => { commitEdits([{ op: 'move', id: layer.id, startMs }, { op: 'resize', id: layer.id, durationMs }]); },
        done: `Capa «${label}» ajustada a ${startMs} ms y ${durationMs} ms.`,
      });
    } });
    const remove = h('button', { type: 'button', class: 'iam-btn iam-btn-quiet', text: 'Quitar', onclick: () => requestChange({
      title: `quitar la capa ${label}`, detail: `Quitaré la capa «${label}» del plan.`,
      rows: [['Capa', label], ['Revisión base', String(state.doc.revision)]],
      apply: () => { commitEdits([{ op: 'remove', id: layer.id }]); },
      done: `Capa «${label}» quitada del plan.`,
    }) });
    return h('div', { class: 'iam-plan-row', 'data-selected': String(state.selectedLayer === layer.id) },
      h('div', { class: 'iam-plan-name' }, h('strong', { text: label }), h('small', { text: layer.id })),
      h('label', {}, 'Inicio (ms)', start),
      h('label', {}, 'Duración (ms)', duration),
      h('div', { class: 'iam-row-actions' }, save, remove));
  }));
  const pendingHost = $('#iam-plan-pending');
  const active = state.pending.filter((proposal) => proposal.status === 'pending');
  pendingHost.replaceChildren(...(active.length ? active.map(proposalCard) : [h('p', { class: 'iam-empty', text: 'No hay propuestas pendientes. En modo Agente Code, los cambios se proponen y esperan tu permiso.' })]));
}

/* Comportamientos */
function renderBehaviorView() {
  const grid = $('#iam-beh-grid');
  grid.replaceChildren(...PRIMITIVES.map((primitive) => h('button', {
    type: 'button', class: 'iam-beh', 'aria-pressed': String(state.primitive === primitive.id),
    onclick: () => { state.primitive = primitive.id; renderBehaviorView(); },
  }, h('span', { class: 'iam-tag', text: primitive.group }), h('b', { text: primitive.title }), h('small', { text: `${primitive.id} · ${primitive.text}` }))));
  const select = $('#iam-beh-target');
  const options = layers().map((layer) => h('option', { value: layer.id, text: `${layerLabel(layer.id)} (${layer.id})` }));
  select.replaceChildren(...options);
  if (layerExists(state.selectedLayer)) select.value = state.selectedLayer;
  $('#iam-beh-status').textContent = state.behavior
    ? `Aplicado en la vista previa: ${primitiveTitle(state.behavior.primitive)} sobre ${layerLabel(state.behavior.target)}. Es una primitiva local, no un activo certificado.`
    : 'Sin comportamiento aplicado. Elige una primitiva y una capa destino.';
}

/* Trabajos */
function renderJobs() {
  const pipeline = $('#iam-pipeline');
  if (!pipeline.childElementCount) {
    pipeline.replaceChildren(...PIPELINE.map(([name, description, status], index) => h('li', { 'data-state': status },
      h('span', { class: 'iam-step-ic', 'aria-hidden': 'true', text: String(index + 1) }),
      h('div', {}, h('b', { text: name }), h('small', { text: description })))));
  }
  $('#iam-job-status').textContent = `Render real: ${integrationStatus.renderEnabled ? 'activado' : 'no conectado'} · ${state.jobs.length} ${state.jobs.length === 1 ? 'trabajo sintético' : 'trabajos sintéticos'}.`;
  const host = $('#iam-jobs');
  host.replaceChildren(...(state.jobs.length ? state.jobs.map((job) => h('article', { class: 'iam-row-card iam-job' },
    h('div', { class: 'iam-row-main' },
      h('strong', {}, h('span', { class: 'iam-tag', text: 'Sintético' }), `${job.format.toUpperCase()} · ${job.id}`),
      h('small', { text: `Revisión ${job.revision} · ${job.note}` }),
      h('code', { text: JSON.stringify({ synthetic: true, format: job.format, revision: job.revision, output: null }) }))) )
    : [h('p', { class: 'iam-empty', text: 'Sin trabajos. Solicita uno para ver el recibo sintético. No se genera ningún archivo real.' })]));
}

/* Integración */
function renderIntegration() {
  const flags = $('#iam-flags');
  if (!flags.childElementCount) {
    flags.replaceChildren(...Object.entries(integrationStatus).map(([key, value]) => h('span', { class: 'iam-flag', 'data-on': String(Boolean(value)) }, h('i', { 'aria-hidden': 'true' }), `${FLAG_TEXT[key] ?? key}: ${yesNo(value)}`)));
    $('#iam-endpoints').replaceChildren(...ENDPOINTS.map(([route, description]) => h('li', {}, h('code', { text: route }), h('span', { text: description }))));
    $('#iam-host-caps').replaceChildren(...capabilityNames.map((name) => h('span', { class: 'iam-chip', text: `${name} · ${CAPABILITY_TEXT[name] ?? ''}` })));
    $('#iam-caps').replaceChildren(...capabilityRegistry.map((capability) => h('div', { class: 'iam-cap' },
      h('code', { text: capability.id }), h('span', { text: capability.title }), h('small', { text: capability.description }), h('small', { text: `madurez: ${capability.maturity}` }))));
  }
}

/* ---------- compositor, comandos y encargos ---------- */
function send(raw) {
  const text = raw.trim();
  if (!text) return;
  closeHelp();
  const actorId = state.actor === 'humano' ? 'persona' : 'agente';
  addMessage(actorId, text);
  addLog(actorId, `«${clip(text, 90)}»`, 'info');
  handle(text);
  renderThread();
  scrollThread();
}
function asCommand(text) { return norm(text).replace(/\s+/g, ' ').trim(); }
function handle(raw) {
  const command = asCommand(raw);
  if (/^(ayuda|\?|comandos)$/.test(command)) {
    answer('Comandos: estado · capas · biblioteca [término] · añadir <ficha> · animar <primitiva> [capa] · mover <capa> <ms> · duración <capa> <ms> · quitar <capa> · deshacer · rehacer · render [formato] · exportar. También entiendo un encargo libre y lo convierto en propuesta.');
    return;
  }
  if (/^(estado|status)$/.test(command)) {
    const spec = state.doc.composition.spec;
    answer(`Revisión ${state.doc.revision} · ${spec.layers.length} capas · ${spec.durationMs} ms · comportamiento: ${state.behavior ? primitiveTitle(state.behavior.primitive) + ' en ' + layerLabel(state.behavior.target) : 'ninguno'}. Biblioteca: ${cardList.length} fichas y ${assetList.length} activos. Integración: instalado ${yesNo(integrationStatus.installed)}, conectado ${yesNo(integrationStatus.connected)}, render ${yesNo(integrationStatus.renderEnabled)}. Vista local sintética.`);
    return;
  }
  if (/^(capas|plan)$/.test(command)) {
    const list = layers().map((layer) => `${layerLabel(layer.id)} (${layer.id}): ${layer.startMs}–${layer.startMs + layer.durationMs} ms`).join(' · ');
    answer(`Plan revisión ${state.doc.revision}: ${list}.`);
    return;
  }
  if (/^biblioteca\b/.test(command)) {
    const query = raw.trim().split(/\s+/).slice(1).join(' ');
    state.libQuery = query.toLowerCase();
    state.libCollection = 'all';
    $('#iam-lib-search').value = query;
    setView('biblioteca');
    renderLibrary();
    const found = cardList.filter((card) => !query || `${card.title} ${card.keywords.join(' ')} ${card.description}`.toLowerCase().includes(state.libQuery));
    addMessage('sistema', `Biblioteca abierta${query ? ` para «${query}»` : ''}: ${found.length} fichas. ${found.slice(0, 3).map((card) => card.title).join(' · ')}`);
    return;
  }
  if (/^(permitir|aprobar|aceptar)$/.test(command)) {
    const pending = [...state.pending].reverse().find((proposal) => proposal.status === 'pending');
    if (pending) decideProposal(pending, true); else answer('No hay propuestas pendientes.');
    return;
  }
  if (/^(denegar|rechazar)$/.test(command)) {
    const pending = [...state.pending].reverse().find((proposal) => proposal.status === 'pending');
    if (pending) decideProposal(pending, false); else answer('No hay propuestas pendientes.');
    return;
  }
  if (/^(exportar|exporta|descargar)$/.test(command)) {
    downloadDocument();
    answer(`Documento exportado: motion-document.json (revisión ${state.doc.revision}).`);
    return;
  }
  const renderMatch = command.match(/^(?:render|renderizar|renderiza)\s*(svg|webm|mp4|glb|webp)?$/);
  if (renderMatch) {
    const format = renderMatch[1] ?? 'mp4';
    requestChange({
      title: `crear un trabajo de render sintético (${format.toUpperCase()})`, short: 'crear',
      detail: 'No hay worker de render conectado en esta vista local. Registraré un trabajo marcado como sintético, sin vídeo ni archivo real.',
      rows: [['Formato', format.toUpperCase()], ['Revisión', String(state.doc.revision)], ['Render real', 'no conectado']],
      apply: () => {
        state.jobs.push({ id: `job-${String(++state.jobSeq).padStart(3, '0')}`, format, revision: state.doc.revision, note: 'Trabajo sintético de vista local. Sin archivo generado.' });
        renderJobs();
      },
      done: `Trabajo sintético registrado en formato ${format.toUpperCase()}. No se generó ningún archivo real.`,
    });
    return;
  }
  const animateMatch = command.match(/^(?:animar|anima|aplicar|aplica)\s+(.+)$/);
  if (animateMatch) {
    const tokens = animateMatch[1].split(' ').filter(Boolean);
    const primitive = PRIMITIVES.find((item) => tokens.some((token) => item.words.includes(token)));
    if (!primitive) { answer('Primitiva no reconocida. Usa: respira, flota, deriva, asienta, enfoca, orbita, pulso, revela, cascada, pliega, emerge o disuelve.'); return; }
    const layerToken = layerTokenFrom(tokens);
    const target = layerToken ? findLayerByToken(layerToken).id : (layerExists(state.selectedLayer) ? state.selectedLayer : layers().at(-1).id);
    proposeBehavior(primitive, target);
    return;
  }
  const moveMatch = command.match(/^(?:mover|mueve)\s+(\S+)\s+(\d+)\s*(?:ms)?$/);
  if (moveMatch) {
    const layer = findLayerByToken(moveMatch[1]);
    if (!layer) { answer(`No encuentro la capa «${moveMatch[1]}» en el plan.`); return; }
    const startMs = Number(moveMatch[2]);
    requestChange({
      title: `mover la capa ${layerLabel(layer.id)} a ${startMs} ms`, short: 'mover',
      detail: `Cambiaré el inicio de «${layerLabel(layer.id)}» a ${startMs} ms.`,
      rows: [['Capa', layerLabel(layer.id)], ['Inicio', `${startMs} ms`], ['Revisión base', String(state.doc.revision)]],
      apply: () => { commitEdits([{ op: 'move', id: layer.id, startMs }]); },
      done: `Capa «${layerLabel(layer.id)}» movida a ${startMs} ms.`,
    });
    return;
  }
  const resizeMatch = command.match(/^(?:duracion|durar|dura)\s+(\S+)\s+(\d+)\s*(?:ms)?$/);
  if (resizeMatch) {
    const layer = findLayerByToken(resizeMatch[1]);
    if (!layer) { answer(`No encuentro la capa «${resizeMatch[1]}» en el plan.`); return; }
    const durationMs = Number(resizeMatch[2]);
    requestChange({
      title: `cambiar la duración de ${layerLabel(layer.id)} a ${durationMs} ms`, short: 'ajustar',
      detail: `Daré ${durationMs} ms a la capa «${layerLabel(layer.id)}».`,
      rows: [['Capa', layerLabel(layer.id)], ['Duración', `${durationMs} ms`], ['Revisión base', String(state.doc.revision)]],
      apply: () => { commitEdits([{ op: 'resize', id: layer.id, durationMs }]); },
      done: `Capa «${layerLabel(layer.id)}» con ${durationMs} ms.`,
    });
    return;
  }
  const removeMatch = command.match(/^(?:quitar|quita|eliminar|elimina|borrar|borra)\s+(\S+)$/);
  if (removeMatch) {
    const layer = findLayerByToken(removeMatch[1]);
    if (!layer) { answer(`No encuentro la capa «${removeMatch[1]}» en el plan.`); return; }
    requestChange({
      title: `quitar la capa ${layerLabel(layer.id)}`, short: 'quitar',
      detail: `Quitaré la capa «${layerLabel(layer.id)}» del plan.`,
      rows: [['Capa', layerLabel(layer.id)], ['Revisión base', String(state.doc.revision)]],
      apply: () => { commitEdits([{ op: 'remove', id: layer.id }]); },
      done: `Capa «${layerLabel(layer.id)}» quitada.`,
    });
    return;
  }
  const addMatch = command.match(/^(?:anadir|anade)\s+(.+)$/);
  if (addMatch) {
    const card = findCard(addMatch[1]);
    if (!card) { answer(`No encuentro ninguna ficha para «${addMatch[1]}». Prueba con Correo, Conversaciones, Clientes o busca en Biblioteca.`); return; }
    proposeCard(card);
    return;
  }
  if (/^(deshacer|undo)$/.test(command)) {
    requestChange({
      title: 'deshacer el último cambio', short: 'deshacer', detail: 'Volveré al estado anterior del plan.',
      rows: [['Revisión base', String(state.doc.revision)]],
      apply: () => { state.doc = store.undo(state.doc.revision); },
      done: `Deshecho. El plan queda en la revisión ${state.doc.revision}.`,
    });
    return;
  }
  if (/^(rehacer|redo)$/.test(command)) {
    requestChange({
      title: 'rehacer el último cambio deshecho', short: 'rehacer', detail: 'Recuperaré el estado siguiente del plan.',
      rows: [['Revisión base', String(state.doc.revision)]],
      apply: () => { state.doc = store.redo(state.doc.revision); },
      done: `Rehecho. El plan queda en la revisión ${state.doc.revision}.`,
    });
    return;
  }
  interpretBriefing(raw);
}
function proposeBehavior(primitive, targetId) {
  requestChange({
    title: `aplicar «${primitive.title}» a la capa ${layerLabel(targetId)}`, short: 'aplicar',
    detail: `Pondré el comportamiento ${primitive.title} (${primitive.id}) sobre la capa «${layerLabel(targetId)}» en la vista previa local.`,
    rows: [['Primitiva', `${primitive.title} (${primitive.id})`], ['Grupo', primitive.group], ['Capa', layerLabel(targetId)], ['Revisión base', String(state.doc.revision)]],
    apply: () => applyBehavior(primitive.id, targetId),
    done: `Comportamiento «${primitive.title}» aplicado a «${layerLabel(targetId)}» en la vista previa.`,
  });
}
function proposeCard(card) {
  requestChange({
    title: `añadir «${card.title}» al plan`, short: 'añadir',
    detail: `Añadiré la ficha «${card.title}» de la biblioteca como capa de la escena sintética.`,
    rows: [['Ficha', card.title], ['Colección', COLLECTIONS[card.collection] ?? card.collection], ['Activos', String(card.assetIds.length)], ['Revisión base', String(state.doc.revision)]],
    apply: () => { addCardLayer(card); },
    done: `Ficha «${card.title}» añadida como capa.`,
  });
}
function interpretBriefing(text) {
  const haystack = norm(text);
  const tokens = haystack.split(/[^a-z0-9]+/).filter((token) => token.length > 2);
  let card = null, best = 0;
  for (const candidate of cardList) {
    const title = norm(candidate.title);
    const words = norm([candidate.title, candidate.keywords.join(' ')].join(' '));
    let score = 0;
    for (const token of tokens) {
      if (title.split(' ').some((word) => word.includes(token) || token.includes(word) && word.length > 3)) score += 2;
      else if (words.includes(token)) score += 1;
    }
    if (score > best) { best = score; card = candidate; }
  }
  const already = card ? layerExists('card-' + card.id) : false;
  const chosenCard = best > 0 && !already ? card : null;
  const guess = [['flot', 'float'], ['respir', 'breathe'], ['revel', 'reveal'], ['aparec', 'reveal'], ['puls', 'pulse'], ['orbit', 'orbit'], ['gir', 'orbit'], ['deriv', 'drift'], ['asent', 'settle'], ['enfoc', 'focus'], ['cascad', 'cascade'], ['plieg', 'fold'], ['emerge', 'emerge'], ['disuelt', 'dissolve'], ['disolv', 'dissolve']].find(([word]) => haystack.includes(word));
  const primitive = guess ? PRIMITIVES.find((item) => item.id === guess[1]) : PRIMITIVES.find((item) => item.id === 'float');
  if (chosenCard) {
    const layerId = 'card-' + chosenCard.id;
    if (layers().length >= 12) { answer('El plan admite como máximo 12 capas. Quita una antes de añadir otra.'); return; }
    requestChange({
      title: `añadir «${chosenCard.title}» y animarla con ${primitive.title}`, short: 'aplicar',
      detail: `El encargo menciona «${chosenCard.title}». Añadiré esa ficha de la biblioteca como capa y aplicaré el comportamiento ${primitive.title} en la vista previa local.`,
      rows: [['Ficha', chosenCard.title], ['Colección', COLLECTIONS[chosenCard.collection] ?? chosenCard.collection], ['Comportamiento', primitive.title], ['Revisión base', String(state.doc.revision)]],
      apply: () => { addCardLayer(chosenCard); applyBehavior(primitive.id, layerId); },
      done: `Ficha «${chosenCard.title}» añadida y comportamiento «${primitiveTitle(primitive.id)}» aplicado.`,
    });
    return;
  }
  const layerToken = layerTokenFrom(tokens);
  const target = layerToken ? findLayerByToken(layerToken).id : (layerExists(state.selectedLayer) ? state.selectedLayer : layers().at(-1)?.id ?? 'kpi');
  proposeBehavior(primitive, target);
}

function downloadDocument() {
  const documentJson = store.snapshot();
  const blob = new Blob([JSON.stringify(documentJson, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = h('a', { href: url, download: 'motion-document.json' });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  addLog(state.actor === 'humano' ? 'persona' : 'agente', `documento exportado · revisión ${documentJson.revision}`, 'ok');
}

/* ---------- panel de salida ---------- */
function dockBounds() {
  const column = $('.iam-stagecol');
  const footer = $('.iam-bottom');
  const min = 150;
  const max = Math.max(min, column.clientHeight - footer.offsetHeight - 130);
  return { min, max, column: column.clientHeight };
}
function dockHeight() {
  const { min, max, column } = dockBounds();
  return Math.max(min, Math.min(max, Math.round(column * state.dock.ratio)));
}
function applyDockHeight() {
  if (!state.dock.open) return;
  const height = state.dockDrag ?? dockHeight();
  const dock = $('#iam-dock');
  dock.style.height = `${height}px`;
  $('#iam-grip').setAttribute('aria-valuenow', String(Math.round((height / Math.max(1, $('.iam-stagecol').clientHeight)) * 100)));
}
function renderDock() {
  const dock = $('#iam-dock');
  dock.hidden = !state.dock.open;
  dock.dataset.tab = state.dock.tab;
  for (const tab of $$('[role="tab"]', dock)) tab.setAttribute('aria-selected', String(tab.dataset.dock === state.dock.tab));
  for (const dot of $$('[data-tab-dot]', dock)) {
    if (dot.dataset.tabDot === state.dock.tab) dot.setAttribute('data-on', ''); else dot.removeAttribute('data-on');
  }
  for (const panel of $$('[data-panel]', dock)) panel.hidden = panel.dataset.panel !== state.dock.tab;
  if (!state.dock.open || state.dock.tab !== 'video') stopPlayback();
  if (state.dock.open) applyDockHeight();
  renderContext();
}
function setDock(open, tab) {
  if (open && tab) {
    if (state.dock.open && state.dock.tab === tab) open = false;
    else state.dock.tab = tab;
  }
  state.dock.open = open;
  state.dockDrag = null;
  renderDock();
  if (open && state.dock.tab === 'terminal') { const panel = $('#iam-panel-terminal'); panel.scrollTop = panel.scrollHeight; }
  if (open && state.dock.tab === 'video') syncStageTime();
}
function afterChange() {
  if (state.behavior && !layerExists(state.behavior.target)) state.behavior = null;
  if (!layerExists(state.selectedLayer)) state.selectedLayer = layers()[0]?.id ?? '';
  state.time = Math.min(state.time, state.doc.composition.spec.durationMs);
  renderStage();
  renderTimeline();
  renderPlanView();
  renderBehaviorView();
  renderJobs();
  if (state.view === 'biblioteca') renderLibrary();
  renderContext();
}

/* ---------- ayuda ---------- */
const COMMANDS = [
  ['estado', 'Resumen del plan, biblioteca e integración'],
  ['capas', 'Lista las capas del plan'],
  ['biblioteca correo', 'Busca fichas de la biblioteca'],
  ['añadir Correo', 'Añade una ficha al plan como capa'],
  ['animar flotar kpi', 'Aplica una primitiva a una capa'],
  ['mover kpi 600', 'Cambia el inicio de una capa'],
  ['duración kpi 900', 'Cambia la duración de una capa'],
  ['quitar detalle', 'Quita una capa del plan'],
  ['deshacer', 'Deshace el último cambio'],
  ['render mp4', 'Crea un trabajo de render sintético'],
  ['exportar', 'Descarga el MotionDocument JSON'],
];
function renderHelp() {
  const menu = $('#iam-help-menu');
  menu.replaceChildren(...COMMANDS.map(([command, description]) => h('button', {
    type: 'button', role: 'menuitem', onclick: () => {
      const input = $('#iam-input');
      input.value = command;
      closeHelp();
      input.focus();
    },
  }, h('code', { text: command }), h('small', { text: description }))));
}
function openHelp() {
  $('#iam-help-menu').hidden = false;
  $('#iam-help').setAttribute('aria-expanded', 'true');
}
function closeHelp() {
  $('#iam-help-menu').hidden = true;
  $('#iam-help').setAttribute('aria-expanded', 'false');
}
function toggleHelp() {
  if ($('#iam-help-menu').hidden) openHelp(); else closeHelp();
}

/* ---------- eventos ---------- */
renderHelp();
$('#iam-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = $('#iam-input');
  const text = input.value;
  if (!text.trim()) return;
  input.value = '';
  input.style.height = 'auto';
  send(text);
});
$('#iam-input').addEventListener('input', (event) => {
  const input = event.currentTarget;
  input.style.height = 'auto';
  input.style.height = Math.min(140, input.scrollHeight) + 'px';
});
$('#iam-input').addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); $('#iam-form').requestSubmit(); }
  if (event.key === 'Escape') closeHelp();
});
$('#iam-help').addEventListener('click', toggleHelp);
$('#iam-menu').addEventListener('click', () => {
  if ($('#iam-rail').getAttribute('data-open') === 'true') closeRail(); else openRail();
});
$('#iam-scrim').addEventListener('click', closeRail);
$$('.iam-nav button').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));
$$('.iam-actor button').forEach((button) => button.addEventListener('click', () => {
  state.actor = button.dataset.actor;
  addLog(state.actor === 'humano' ? 'persona' : 'agente', state.actor === 'humano' ? 'modo persona: los cambios se aplican directos' : 'modo Agente Code: los cambios se proponen y esperan permiso', 'info');
  renderContext();
  renderThread();
  scrollThread();
}));
$('#iam-lib-search').addEventListener('input', (event) => { state.libQuery = event.target.value; renderLibrary(); });
$('#iam-plan-rows').addEventListener('keydown', (event) => { if (event.key === 'Enter' && event.target.tagName === 'INPUT') event.target.closest('.iam-plan-row')?.querySelector('.iam-btn-soft')?.click(); });
$('#iam-undo').addEventListener('click', () => send('deshacer'));
$('#iam-redo').addEventListener('click', () => send('rehacer'));
$('#iam-export').addEventListener('click', () => { downloadDocument(); flashPlanStatus(`Documento exportado: revisión ${state.doc.revision}.`); });
$('#iam-job-export').addEventListener('click', () => { downloadDocument(); $('#iam-job-status').textContent = `Documento exportado: revisión ${state.doc.revision}.`; });
$('#iam-job-request').addEventListener('click', () => send(`render ${$('#iam-job-format').value}`));
$('#iam-beh-apply').addEventListener('click', () => {
  const primitive = PRIMITIVES.find((item) => item.id === state.primitive);
  const target = $('#iam-beh-target').value;
  if (!primitive) return;
  if (!layerExists(target)) { $('#iam-beh-status').textContent = 'Elige una capa destino del plan.'; return; }
  proposeBehavior(primitive, target);
});
function flashPlanStatus(text) { $('#iam-plan-status').textContent = text; }

$('#iam-play').addEventListener('click', togglePlayback);
$('#iam-seek').addEventListener('input', (event) => { stopPlayback(); state.time = Number(event.target.value); syncStageTime(); });
$('#iam-format').addEventListener('change', (event) => { $('#iam-stage').dataset.format = event.target.value; });
$('#iam-dock-close').addEventListener('click', () => setDock(false));
$('#iam-open-terminal').addEventListener('click', () => setDock(true, 'terminal'));
$('#iam-open-video').addEventListener('click', () => setDock(true, 'video'));
for (const tab of $$('[role="tab"]', $('#iam-dock'))) tab.addEventListener('click', () => { state.dock.tab = tab.dataset.dock; renderDock(); });

/* Tirador del panel: arrastre táctil y teclado */
const grip = $('#iam-grip');
grip.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  grip.setPointerCapture(event.pointerId);
  const dock = $('#iam-dock');
  state.dockDrag = { y: event.clientY, height: dock.offsetHeight };
  dock.dataset.dragging = '';
});
grip.addEventListener('pointermove', (event) => {
  if (!state.dockDrag) return;
  const { min, max } = dockBounds();
  const height = Math.max(70, Math.min(max, state.dockDrag.height + state.dockDrag.y - event.clientY));
  state.dockDrag.current = height;
  $('#iam-dock').style.height = `${height}px`;
});
function endDockDrag() {
  if (!state.dockDrag) return;
  const height = state.dockDrag.current ?? state.dockDrag.height;
  delete $('#iam-dock').dataset.dragging;
  state.dockDrag = null;
  if (height < 110) { setDock(false); return; }
  state.dock.ratio = height / Math.max(1, $('.iam-stagecol').clientHeight);
  applyDockHeight();
}
grip.addEventListener('pointerup', endDockDrag);
grip.addEventListener('pointercancel', endDockDrag);
grip.addEventListener('keydown', (event) => {
  if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
  event.preventDefault();
  const { min, max } = dockBounds();
  const current = $('#iam-dock').offsetHeight + (event.key === 'ArrowUp' ? 40 : -40);
  if (current < 110) { setDock(false); return; }
  state.dock.ratio = Math.max(min, Math.min(max, current)) / Math.max(1, $('.iam-stagecol').clientHeight);
  applyDockHeight();
});
window.addEventListener('resize', () => { if (state.dock.open) applyDockHeight(); renderContext(); });
window.addEventListener('pagehide', () => { cancelAnimationFrame(state.raf); state.playing = false; });

/* ---------- arranque ---------- */
$('#iam-rail-lib').textContent = `${cardList.length} fichas · ${assetList.length} activos`;
addLog('agente', 'panel listo · vista local sintética · sin red', 'info');
addLog('persona', 'plan cargado en revisión 0 · 3 capas', 'ok');
renderStage();
renderTimeline();
renderPlanView();
renderBehaviorView();
renderJobs();
renderIntegration();
renderThread();
renderContext();
renderPlayButton();
renderDock();
