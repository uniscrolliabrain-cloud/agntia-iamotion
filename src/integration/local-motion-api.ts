// Local Hono surface exposing all C8 package operations behind host identity and claim keys.
import { Hono } from 'hono';
import { z, ZodError } from 'zod';
import { createIAMotionCapabilityPackage, type MotionPackageHost } from '../sdk/capability-package.js';

const Id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,95}$/u);
const Identity = z.strictObject({ tenantId: Id, actorId: Id });
const BODY_LIMIT = 65536;

async function readJson(request: Request): Promise<{ ok: true; body: unknown } | { ok: false }> {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json' || !request.body) return { ok: false };
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let data = '';
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > BODY_LIMIT) {
        await reader.cancel();
        return { ok: false };
      }
      data += decoder.decode(next.value, { stream: true });
    }
    return { ok: true, body: JSON.parse(data + decoder.decode()) as unknown };
  } catch {
    return { ok: false };
  } finally {
    reader.releaseLock();
  }
}

function errorResponse(error: unknown): { status: number; body: { status: string; code?: string; detail?: string } } {
  if (error instanceof ZodError) return { status: 400, body: { status: 'invalid_request' } };
  const raw = error instanceof Error ? error.message : '';
  const parsed = /^(IAMOTION_[A-Z0-9_]+)(?::\s*(.{1,240}))?$/u.exec(raw);
  const code = parsed ? parsed[1] : 'INTERNAL';
  const detail = parsed?.[2]?.trim();
  const withDetail = (body: { status: string; code?: string }): { status: string; code?: string; detail?: string } =>
    detail ? { ...body, detail } : body;
  if (code === 'INTERNAL') return { status: 500, body: { status: 'error', code } };
  if (code.endsWith('_PRINCIPAL_REQUIRED')) return { status: 403, body: { status: 'denied', code } };
  if (code === 'IAMOTION_TEMPLATE_UNKNOWN') return { status: 404, body: withDetail({ status: 'unknown_template', code }) };
  if (code.endsWith('_REVOKED') || code === 'IAMOTION_RENDER_IDEMPOTENCY_CONFLICT' || code === 'IAMOTION_JOB_QUEUE_CONFLICT') {
    return { status: 409, body: withDetail({ status: 'conflict', code }) };
  }
  if (code.endsWith('_DENIED') || code.includes('_UNAUTHORIZED') || code.endsWith('_SCOPE_DENIED')) {
    return { status: 403, body: withDetail({ status: 'denied', code }) };
  }
  if (code.endsWith('_UNAVAILABLE') || code.endsWith('_NOT_CONFIGURED')) return { status: 503, body: withDetail({ status: 'unavailable', code }) };
  if (code.endsWith('_BUDGET') || code.endsWith('_TOO_LARGE') || code === 'IAMOTION_JOB_QUEUE_FULL') return { status: 413, body: withDetail({ status: 'budget', code }) };
  if (code.includes('_REJECTED_') || code.startsWith('IAMOTION_PROPOSAL_') || code.startsWith('IAMOTION_PREVIEW_') ||
      code.startsWith('IAMOTION_INTENT_') || code.startsWith('IAMOTION_TEMPLATE_') ||
      code === 'IAMOTION_JOB_RESULT_INVALID' || code === 'IAMOTION_RENDER_POLICY_INVALID') {
    return { status: 422, body: withDetail({ status: 'rejected', code }) };
  }
  return { status: 400, body: withDetail({ status: 'invalid_request', code }) };
}

export interface LocalMotionApiPorts {
  host: MotionPackageHost;
  /** Host-owned request authentication. Must return {tenantId, actorId} or throw. */
  identify(request: Request): Promise<unknown>;
}

/** Create a Hono app with GET /v1/motion/manifest and POST /v1/motion/:capability. */
export function createLocalMotionApi(ports: LocalMotionApiPorts) {
  const app = new Hono();
  const pkg = createIAMotionCapabilityPackage(ports.host);
  const capabilityIds = new Set(pkg.manifest.capabilities.map((capability) => capability.id));

  async function identityFor(request: Request) {
    try {
      const parsed = Identity.safeParse(await ports.identify(request));
      return parsed.success ? parsed.data : undefined;
    } catch {
      return undefined;
    }
  }

  app.get('/v1/motion/manifest', async (c) => {
    if (!await identityFor(c.req.raw)) return c.json({ status: 'denied' }, 403);
    return c.json(pkg.manifest);
  });

  app.post('/v1/motion/:capability', async (c) => {
    const capability = c.req.param('capability');
    if (!capabilityIds.has(capability)) return c.json({ status: 'unknown_capability' }, 404);
    const identity = await identityFor(c.req.raw);
    if (!identity) return c.json({ status: 'denied' }, 403);
    const idempotencyKey = c.req.header('x-idempotency-key');
    if (!idempotencyKey || !Id.safeParse(idempotencyKey).success) {
      return c.json({ status: 'invalid_idempotency_key' }, 400);
    }
    const input = await readJson(c.req.raw);
    if (!input.ok) return c.json({ status: 'invalid_request' }, 400);
    try {
      const result = await pkg.executors[capability](input.body, {
        tenantId: identity.tenantId, actorId: identity.actorId,
        idempotencyKey, signal: c.req.raw.signal,
      });
      const body = { status: result.outcome, output: result.output, ...(result.externalRef ? { externalRef: result.externalRef } : {}) };
      return c.json(body, result.outcome === 'accepted' ? 202 : 200);
    } catch (error) {
      const mapped = errorResponse(error);
      return c.json(mapped.body, mapped.status as 400 | 403 | 409 | 413 | 422 | 500 | 503);
    }
  });

  return app;
}
