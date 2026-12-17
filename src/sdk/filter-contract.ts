import { z } from 'zod';
import { motionFilterCatalogData } from './filter-catalog-data.js';
import type { MotionFrame } from './filter-frame.js';

/**
 * Ola 4 (H5): typed FX contract for the 200-filter catalog
 * (docs/vision/2026-12-15-CATALOGO-200-FILTROS-VISUALES.md).
 *
 * Honesty rule: a filter is `implemented-frame` only when a real kernel
 * exists in filter-implementations.ts operating on a pure RGBA frame in
 * JS (no DOM). Everything that needs a mesh, a 3D scene/camera, depth,
 * font/text rasterization, vector paths or a physics simulation is
 * `declared`: present in the catalog with its adapter, required signal
 * and exact pending reason, and applying it denies closed with
 * IAMOTION_FILTER_NOT_IMPLEMENTED instead of faking a frame version.
 * History/event/audio filters are implemented because the host supplies
 * the recorded track (history frames, pointer/gesture events, audio
 * energy samples) in the authorized specification; without that signal
 * they deny closed too.
 */
export type MotionFilterSignal =
 | 'frame' | 'secondary-frame' | 'history' | 'event' | 'audio'
 | 'mesh' | 'scene' | 'camera' | 'depth' | 'text' | 'vector'
 | 'simulation' | 'surface';
export type MotionFilterAdapter =
 | 'frame-js' | 'webgl-scene' | 'mesh' | 'camera' | 'depth-layers'
 | 'text-rasterizer' | 'vector' | 'simulation' | 'surface-simulation';
export type MotionFilterStatus = 'implemented-frame' | 'declared';

export interface MotionFilterParameter {
 name: string;
 type: 'number' | 'integer' | 'boolean' | 'enum' | 'color';
 unit: string;
 min?: number;
 max?: number;
 default: number | boolean | string;
 options?: string[];
}
export interface MotionFilterDefinition {
 id: string;
 version: '1.0.0';
 name: string;
 family: string;
 familyIndex: number;
 description: string;
 technique: string;
 status: MotionFilterStatus;
 adapter: MotionFilterAdapter;
 /** Exact reason when declared; absent when implemented. */
 pendingReason?: string;
 inputs: MotionFilterSignal[];
 outputs: MotionFilterSignal[];
 /** Specific parameters from the catalog, typed with unit/range/default. */
 parameters: MotionFilterParameter[];
 /** Common contract every filter carries (see commonFilterParameters). */
 common: {
  seed: true; mask: true; blend: true; order: true;
  colorSpace: 'srgb-or-linear'; alpha: 'straight-or-premultiplied';
  reducedMotion: 'freeze-time'; antiFlash: 'luminance-delta-cap';
 };
 perf: { costClass: number; estimatedMsPerMegapixel: number };
}

/** Common parameters accepted on every filter node. */
export const commonFilterParameters: MotionFilterParameter[] = [
 { name: 'enabled', type: 'boolean', unit: 'bool', default: true },
 { name: 'intensity', type: 'number', unit: 'ratio', min: 0, max: 1, default: 1 },
 { name: 'mix', type: 'number', unit: 'ratio', min: 0, max: 1, default: 1 },
 { name: 'blendMode', type: 'enum', unit: 'mode', default: 'normal',
  options: ['normal', 'screen', 'multiply', 'overlay', 'add'] },
 { name: 'maskKind', type: 'enum', unit: 'mode', default: 'none',
  options: ['none', 'alpha', 'luminance', 'inverse-luminance', 'frame'] },
 { name: 'order', type: 'integer', unit: 'index', min: 0, max: 1024, default: 0 },
 { name: 'startMs', type: 'number', unit: 'ms', min: 0, max: 300000, default: 0 },
 { name: 'durationMs', type: 'number', unit: 'ms', min: 1, max: 300000, default: 1000 },
 { name: 'easing', type: 'enum', unit: 'curve', default: 'linear',
  options: ['linear', 'ease-in', 'ease-out', 'ease-in-out'] },
];

const ENUM_OPTIONS: Record<string, string[]> = {
 eje: ['x', 'y', 'z', 'radial'], dirección: ['right', 'left', 'up', 'down', 'diagonal'],
 orientación: ['horizontal', 'vertical'], orden: ['forward', 'reverse', 'radial'],
 curva: ['linear', 'ease-in', 'ease-out', 'ease-in-out'],
 patrón: ['grid', 'hex', 'radial', 'noise'], regla: ['life', 'maze', 'coral', 'growth'],
 alfabeto: ['ascii', 'blocks', 'binary'], campo: ['curl', 'radial', 'linear', 'vortex'],
 textura: ['noise', 'grid', 'paper'], forma: ['circle', 'square', 'diamond', 'line'],
 máscara: ['alpha', 'luminance', 'frame'], mezcla: ['normal', 'screen', 'multiply', 'overlay'],
 paleta: ['spectrum', 'warm', 'cool', 'mono'], anclas: ['corners', 'center', 'grid'],
};
function typeParameter(name: string): MotionFilterParameter {
 const n = name.toLowerCase();
 if (ENUM_OPTIONS[n]) {
  return { name, type: 'enum', unit: 'mode', default: ENUM_OPTIONS[n][0], options: ENUM_OPTIONS[n] };
 }
 if (n === 'color' || n === 'colores') {
  return { name, type: 'color', unit: 'hex-rgb', default: '#7c5cff' };
 }
 if (/ángulo|giro|rotación|inclinación|torsión|fase/.test(n)) {
  return { name, type: 'number', unit: 'deg', min: 0, max: 360, default: 45 };
 }
 if (/niveles/.test(n)) return { name, type: 'integer', unit: 'count', min: 2, max: 16, default: 4 };
 if (/cantidad|nodos|fragmentos|capas|divisiones|sectores|iteraciones|bloques|celdas|filas|columnas|sitios|copias|lados|rebotes|enlaces|polos|fuentes|rejilla/.test(n)) {
  return { name, type: 'integer', unit: 'count', min: 1, max: 64, default: 8 };
 }
 if (/frecuencia/.test(n)) return { name, type: 'number', unit: 'hz', min: 0, max: 10, default: 1 };
 if (/velocidad|tasa/.test(n)) return { name, type: 'number', unit: 'ratio/s', min: 0, max: 4, default: 1 };
 if (/duración|intervalo|vida|retardo|tiempo|ritmo/.test(n)) {
  return { name, type: 'number', unit: 'ms', min: 0, max: 10000, default: 1000 };
 }
 if (/radio|ancho|grosor|espesor|separación|distancia|longitud|altura|escala|tamaño|amplitud|profundidad|apertura|desplazamiento|elongación|paso|alcance|límite/.test(n)) {
  return { name, type: 'number', unit: 'ratio-of-frame', min: 0, max: 2, default: 0.5 };
 }
 return { name, type: 'number', unit: 'ratio', min: 0, max: 1, default: 0.5 };
}

/**
 * Declared (not implemented) filters: exact adapter, required signal and
 * reason. This map is the pending list of record; docs/FILTERS.md mirrors
 * it and a test asserts the two agree with the kernel registry.
 */
export const declaredFilters: Record<string,
 { adapter: MotionFilterAdapter; signal: MotionFilterSignal; reason: string }> = {
 'FX-001': { adapter: 'mesh', signal: 'mesh', reason: 'Desmontar en piezas exige mallas 3D con partes identificadas.' },
 'FX-002': { adapter: 'webgl-scene', signal: 'scene', reason: 'Arquitectura imposible exige escena 3D y cámara.' },
 'FX-003': { adapter: 'webgl-scene', signal: 'scene', reason: 'Portales recursivos exigen render a textura de escenas anidadas.' },
 'FX-004': { adapter: 'webgl-scene', signal: 'scene', reason: 'Galería helicoidal exige múltiples planos 3D navegables.' },
 'FX-005': { adapter: 'mesh', signal: 'mesh', reason: 'Proyección 4D exige geometría generada, no un frame.' },
 'FX-006': { adapter: 'depth-layers', signal: 'depth', reason: 'Parallax cinematográfico exige capas con profundidad real, no un proxy de luminancia.' },
 'FX-007': { adapter: 'camera', signal: 'camera', reason: 'Dolly zoom exige cámara y sujeto en escena.' },
 'FX-008': { adapter: 'camera', signal: 'camera', reason: 'Orbit reveal exige recorrido de cámara alrededor de un objeto.' },
 'FX-009': { adapter: 'mesh', signal: 'mesh', reason: 'Ensamblaje isométrico exige módulos/mallas de escena.' },
 'FX-010': { adapter: 'webgl-scene', signal: 'scene', reason: 'Perspectiva forzada exige escena alineada a un punto de vista.' },
 'FX-015': { adapter: 'mesh', signal: 'mesh', reason: 'Despliegue de caras exige malla con bisagras.' },
 'FX-017': { adapter: 'depth-layers', signal: 'depth', reason: 'Flythrough exige mapa de profundidad estimado y relleno de oclusiones.' },
 'FX-018': { adapter: 'webgl-scene', signal: 'scene', reason: 'Túnel exige escena 3D con anillos y luces.' },
 'FX-020': { adapter: 'camera', signal: 'camera', reason: 'Proyección anamórfica exige calibración cámara/superficie.' },
 'FX-023': { adapter: 'surface-simulation', signal: 'surface', reason: 'Ferrofluido exige simulación de superficie (WebGL), no un warp de frame.' },
 'FX-047': { adapter: 'mesh', signal: 'mesh', reason: 'Tejido exige malla con anclajes y física de tela.' },
 'FX-060': { adapter: 'mesh', signal: 'mesh', reason: 'Desplazamiento oceánico exige superficie/malla con espectro de olas.' },
 'FX-064': { adapter: 'camera', signal: 'camera', reason: 'Viaje de cámara continuo entre escenas exige escena y ruta.' },
 'FX-066': { adapter: 'webgl-scene', signal: 'scene', reason: 'Congelar sujetos mientras la cámara se mueve exige escena 3D.' },
 'FX-072': { adapter: 'depth-layers', signal: 'depth', reason: 'Rack focus exige profundidad por sujeto, no un proxy de luminancia.' },
 'FX-076': { adapter: 'webgl-scene', signal: 'scene', reason: 'Marco de puerta tridimensional exige escena.' },
 'FX-096': { adapter: 'webgl-scene', signal: 'scene', reason: 'Reflejos entre superficies exigen escena con rebotes.' },
 'FX-101': { adapter: 'text-rasterizer', signal: 'text', reason: 'Tipografía cinética exige texto con beats y rasterización de fuente.' },
 'FX-103': { adapter: 'text-rasterizer', signal: 'text', reason: 'Ejes de fuente variable exigen fuente variable y rasterizador.' },
 'FX-105': { adapter: 'mesh', signal: 'mesh', reason: 'Letras sólidas exigen extrusión de glifos a malla.' },
 'FX-106': { adapter: 'text-rasterizer', signal: 'text', reason: 'Partículas que escriben exigen destinos de glifo rasterizados.' },
 'FX-107': { adapter: 'webgl-scene', signal: 'scene', reason: 'Túnel tipográfico exige letras en escena navegable.' },
 'FX-108': { adapter: 'vector', signal: 'vector', reason: 'Caligrafía generativa exige trazos vectoriales con presión.' },
 'FX-109': { adapter: 'text-rasterizer', signal: 'text', reason: 'Scramble de glifos exige texto y fuente.' },
 'FX-111': { adapter: 'vector', signal: 'vector', reason: 'Texto sobre curva exige glifos y ruta vectorial.' },
 'FX-112': { adapter: 'text-rasterizer', signal: 'text', reason: 'Cascada de letras exige glifos individuales con física.' },
 'FX-113': { adapter: 'text-rasterizer', signal: 'text', reason: 'Onda tipográfica exige caracteres posicionados.' },
 'FX-117': { adapter: 'text-rasterizer', signal: 'text', reason: 'Typewriter glitch exige texto secuencial y fuente.' },
 'FX-119': { adapter: 'webgl-scene', signal: 'scene', reason: 'Palabras orbitando un sujeto exigen escena.' },
 'FX-128': { adapter: 'webgl-scene', signal: 'scene', reason: 'Ventana espacial envolvente exige entorno 3D y cámara.' },
 'FX-142': { adapter: 'webgl-scene', signal: 'scene', reason: 'Galería esférica exige múltiples imágenes en escena.' },
 'FX-143': { adapter: 'webgl-scene', signal: 'scene', reason: 'Galería cilíndrica exige múltiples imágenes en escena.' },
 'FX-146': { adapter: 'webgl-scene', signal: 'scene', reason: 'Nube de imágenes exige múltiples assets a distancias reales.' },
 'FX-147': { adapter: 'webgl-scene', signal: 'scene', reason: 'Cinta de Möbius exige geometría de escena.' },
 'FX-158': { adapter: 'depth-layers', signal: 'depth', reason: 'Storyboard encadenado exige múltiples viñetas con profundidad.' },
 'FX-159': { adapter: 'webgl-scene', signal: 'scene', reason: 'Carrusel orbital exige contenidos en escena alrededor de un centro.' },
 'FX-172': { adapter: 'mesh', signal: 'mesh', reason: 'Marching cubes extrae una malla de un campo escalar 3D.' },
 'FX-178': { adapter: 'simulation', signal: 'simulation', reason: 'Rotura de tejido exige simulación de tela con tensión.' },
 'FX-179': { adapter: 'simulation', signal: 'simulation', reason: 'Cascada de cuerpos rígidos exige motor de física/colisiones.' },
 'FX-180': { adapter: 'simulation', signal: 'simulation', reason: 'Colisión de cuerpos blandos exige simulación volumétrica.' },
 'FX-187': { adapter: 'mesh', signal: 'mesh', reason: 'Reconstrucción wireframe exige aristas de malla.' },
};

/** Extra host-supplied signals some implemented frame kernels require. */
const extraSignals: Record<string, MotionFilterSignal[]> = {
 'FX-014': ['secondary-frame'], 'FX-061': ['secondary-frame'],
 'FX-062': ['history'], 'FX-063': ['secondary-frame'],
 'FX-065': ['secondary-frame'], 'FX-068': ['secondary-frame'],
 'FX-069': ['secondary-frame'], 'FX-070': ['secondary-frame'],
 'FX-071': ['secondary-frame'], 'FX-073': ['secondary-frame'],
 'FX-074': ['secondary-frame'], 'FX-075': ['secondary-frame'],
 'FX-077': ['secondary-frame'], 'FX-078': ['secondary-frame'],
 'FX-079': ['secondary-frame'], 'FX-080': ['history'],
 'FX-110': ['secondary-frame'], 'FX-145': ['secondary-frame'],
 'FX-181': ['history'], 'FX-197': ['history'], 'FX-198': ['history'],
 'FX-121': ['event'], 'FX-125': ['event'], 'FX-129': ['event'],
 'FX-130': ['event'], 'FX-133': ['event'], 'FX-134': ['event'],
 'FX-135': ['event'], 'FX-137': ['event'], 'FX-139': ['event'],
 'FX-140': ['event'], 'FX-131': ['audio'],
};

/** Build the full typed catalog; status derives from real kernel presence. */
export function buildMotionFilterCatalog(
 implementedCostClass: ReadonlyMap<string, number>): MotionFilterDefinition[] {
 return motionFilterCatalogData.map(entry => {
  const declared = declaredFilters[entry.id];
  const implemented = implementedCostClass.has(entry.id);
  if (implemented === Boolean(declared)) {
   throw Error('IAMOTION_FILTER_CATALOG_INCONSISTENT:' + entry.id);
  }
  const costClass = implementedCostClass.get(entry.id) ?? 0;
  return {
   id: entry.id, version: '1.0.0', name: entry.name, family: entry.family,
   familyIndex: entry.familyIndex, description: entry.description,
   technique: entry.technique,
   status: implemented ? 'implemented-frame' : 'declared',
   adapter: implemented ? 'frame-js' : declared.adapter,
   ...(declared ? { pendingReason: declared.reason } : {}),
   inputs: declared ? [declared.signal] : ['frame', ...(extraSignals[entry.id] ?? [])],
   outputs: ['frame'],
   parameters: entry.specificParams.map(typeParameter),
   common: {
    seed: true, mask: true, blend: true, order: true,
    colorSpace: 'srgb-or-linear', alpha: 'straight-or-premultiplied',
    reducedMotion: 'freeze-time', antiFlash: 'luminance-delta-cap',
   },
   perf: { costClass, estimatedMsPerMegapixel: costClass * 18 },
  };
 });
}

/** One node of a filter chain/graph as the host specification declares it. */
export const MotionFilterNodeSchema = z.strictObject({
 nodeId: z.string().min(1).max(64),
 filterId: z.string().regex(/^FX-\d{3}$/),
 /** Graph edges: 'source' or earlier nodeIds; second input = secondary. */
 inputs: z.array(z.string().min(1).max(64)).min(1).max(2).optional(),
 enabled: z.boolean().optional(),
 intensity: z.number().min(0).max(1).optional(),
 mix: z.number().min(0).max(1).optional(),
 blendMode: z.enum(['normal', 'screen', 'multiply', 'overlay', 'add']).optional(),
 maskKind: z.enum(['none', 'alpha', 'luminance', 'inverse-luminance', 'frame']).optional(),
 order: z.number().int().min(0).max(1024).optional(),
 seed: z.union([z.string().min(1).max(128),
  z.number().int().min(0).max(0xffffffff)]).optional(),
 startMs: z.number().min(0).max(300000).optional(),
 durationMs: z.number().min(1).max(300000).optional(),
 easing: z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out']).optional(),
 params: z.record(z.string().min(1).max(64),
  z.union([z.number().finite(), z.boolean(), z.string().max(64)])).optional(),
});
export type MotionFilterNode = z.infer<typeof MotionFilterNodeSchema>;

/** Validate node params against the typed definition; fail closed. */
export function validateFilterNodeParams(def: MotionFilterDefinition,
 node: MotionFilterNode): Record<string, number | boolean | string> {
 const resolved: Record<string, number | boolean | string> = {};
 for (const p of def.parameters) resolved[p.name] = p.default;
 for (const [name, value] of Object.entries(node.params ?? {})) {
  const spec = def.parameters.find(p => p.name === name);
  if (!spec) throw Error('IAMOTION_FILTER_PARAM_UNKNOWN:' + def.id + ':' + name);
  if (spec.type === 'number' || spec.type === 'integer') {
   if (typeof value !== 'number' || !Number.isFinite(value)
    || (spec.type === 'integer' && !Number.isInteger(value))
    || value < (spec.min ?? -Infinity) || value > (spec.max ?? Infinity)) {
    throw Error('IAMOTION_FILTER_PARAM_RANGE:' + def.id + ':' + name);
   }
  } else if (spec.type === 'boolean' && typeof value !== 'boolean') {
   throw Error('IAMOTION_FILTER_PARAM_TYPE:' + def.id + ':' + name);
  } else if (spec.type === 'enum'
   && (typeof value !== 'string' || !spec.options?.includes(value))) {
   throw Error('IAMOTION_FILTER_PARAM_ENUM:' + def.id + ':' + name);
  } else if (spec.type === 'color'
   && (typeof value !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(value))) {
   throw Error('IAMOTION_FILTER_PARAM_COLOR:' + def.id + ':' + name);
  }
  resolved[name] = value;
 }
 return resolved;
}

export interface MotionFilterGraphPlan {
 ordered: { node: MotionFilterNode; def: MotionFilterDefinition }[];
 outputNodeId: string;
 estimatedMemoryBytes: number;
 estimatedCostUnits: number;
}

/**
 * Typed chain/graph validation: known + implemented filters only, DAG by
 * construction (inputs must reference 'source' or earlier nodes), signal
 * compatibility (every edge carries frame; extra signals must be among
 * the host-supplied ones), node/memory/cost budgets. Any violation throws
 * a coded error before a single pixel is touched.
 */
export function planFilterGraph(
 catalog: readonly MotionFilterDefinition[],
 nodes: MotionFilterNode[],
 options: {
  outputNodeId?: string;
  maxNodes: number;
  frame: Pick<MotionFrame, 'width' | 'height'>;
  maxMemoryBytes: number;
  maxCostUnits: number;
  availableSignals: ReadonlySet<MotionFilterSignal>;
  allowedFilterIds?: ReadonlySet<string>;
 }): MotionFilterGraphPlan {
 if (nodes.length === 0) throw Error('IAMOTION_FILTER_GRAPH_EMPTY');
 if (nodes.length > options.maxNodes) throw Error('IAMOTION_FILTER_NODE_BUDGET');
 const byId = new Map(catalog.map(d => [d.id, d]));
 const seen = new Set<string>(['source']);
 const ordered: MotionFilterGraphPlan['ordered'] = [];
 let costUnits = 0;
 const pixels = options.frame.width * options.frame.height;
 for (const node of nodes) {
  if (seen.has(node.nodeId)) throw Error('IAMOTION_FILTER_GRAPH_DUPLICATE:' + node.nodeId);
  const def = byId.get(node.filterId);
  if (!def) throw Error('IAMOTION_FILTER_UNKNOWN:' + node.filterId);
  if (options.allowedFilterIds && !options.allowedFilterIds.has(def.id)) {
   throw Error('IAMOTION_FILTER_DENIED:' + def.id);
  }
  if (def.status !== 'implemented-frame') {
   throw Error('IAMOTION_FILTER_NOT_IMPLEMENTED:' + def.id + ':' + def.adapter);
  }
  for (const signal of def.inputs) {
   if (signal !== 'frame' && !options.availableSignals.has(signal)) {
    throw Error('IAMOTION_FILTER_SIGNAL_UNAVAILABLE:' + def.id + ':' + signal);
   }
  }
  const inputs = node.inputs ?? [ordered.length ? ordered[ordered.length - 1].node.nodeId : 'source'];
  for (const input of inputs) {
   if (!seen.has(input)) throw Error('IAMOTION_FILTER_GRAPH_EDGE:' + node.nodeId + ':' + input);
  }
  validateFilterNodeParams(def, node);
  costUnits += def.perf.costClass * pixels;
  ordered.push({ node, def });
  seen.add(node.nodeId);
 }
 const outputNodeId = options.outputNodeId ?? ordered[ordered.length - 1].node.nodeId;
 if (!seen.has(outputNodeId) || outputNodeId === 'source') {
  throw Error('IAMOTION_FILTER_GRAPH_OUTPUT:' + outputNodeId);
 }
 // Peak memory: source + one frame per live node output + working copy.
 const estimatedMemoryBytes = (ordered.length + 2) * pixels * 4;
 if (estimatedMemoryBytes > options.maxMemoryBytes) {
  throw Error('IAMOTION_FILTER_MEMORY_BUDGET');
 }
 if (costUnits > options.maxCostUnits) throw Error('IAMOTION_FILTER_PERF_BUDGET');
 return { ordered, outputNodeId, estimatedMemoryBytes, estimatedCostUnits: costUnits };
}
