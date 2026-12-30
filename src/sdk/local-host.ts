// Convenience host that binds explicit grants to the local render queue, optional proposal and assets ports.
import { createGrantedMotionHost, type MotionGrantConfig } from './granted-host.js';
import { createLocalMotionJobQueue, type LocalMotionBackendOptions, type LocalMotionJobQueue } from '../factory/jobs/local-queue.js';
import { createLocalMotionProposalPort, type LocalMotionProposalOptions } from './local-ports.js';
import type { MotionPackageHost } from './capability-package.js';

export interface LocalMotionHostOptions extends LocalMotionBackendOptions {
  proposal?: LocalMotionProposalOptions;
  assets?: MotionPackageHost['assets'];
}

/**
 * Explicit-grant host with a deterministic local render backend. The queue is exposed so the
 * embedding process can drain pending work; jobs and artifacts persist only when storeDir is set.
 */
export function createLocalMotionHost(configInput: MotionGrantConfig | string, options: LocalMotionHostOptions = {}) {
  const queue: LocalMotionJobQueue = createLocalMotionJobQueue({
    storeDir: options.storeDir, renderer: options.renderer,
    currentRevision: options.currentRevision, maxJobs: options.maxJobs,
  });
  const ports: Pick<MotionPackageHost, 'assets' | 'proposal' | 'render' | 'jobs'> = {
    render: queue, jobs: queue,
  };
  if (options.proposal) ports.proposal = createLocalMotionProposalPort(options.proposal);
  if (options.assets) ports.assets = options.assets;
  const host = createGrantedMotionHost(configInput, ports);
  return { host, queue };
}
