/** Structural bridge only. The host supplies its original C8 validator and approved manifest. */
export declare const packageIdentity: Readonly<{packageName:string;version:string;contractVersion:1}>;
export declare const ids: readonly [
 'iamotion.conversation.score.compile',
 'iamotion.conversation.plan.compile',
 'iamotion.spatial.plan.validate'
];
export interface CandidateExecutionContext {
 tenantId:string;
 actorId:string;
 idempotencyKey:string;
 signal:AbortSignal;
}
export type CandidateExecutor=(input:unknown,context:CandidateExecutionContext)=>Promise<{output:unknown}>;
export declare function createCandidatePackage<M>(
 manifest:unknown,
 validateCapabilityPackage:(raw:{manifest:unknown;executors:unknown})=>{manifest:M;capabilities:readonly unknown[]}
):{manifest:M;executors:Readonly<Record<string,CandidateExecutor>>};

export declare const typographyIds: readonly [...typeof ids,'iamotion.graphics.text.prepare','iamotion.editorial.motion.compile'];
export declare const createTypographyCandidatePackage: typeof createCandidatePackage;

export declare const graphicsIds: readonly [...typeof typographyIds,'iamotion.graphics.composition.validate','iamotion.spatial.tiles.layout'];
export declare const createGraphicsCandidatePackage: typeof createCandidatePackage;

export declare const visualIds: readonly [...typeof graphicsIds,'iamotion.graphics.shape.validate','iamotion.graphics.shape.morph.negotiate','iamotion.graphics.shape.svg.serialize','iamotion.materials.optical.resolve'];
export declare const createVisualCandidatePackage: typeof createCandidatePackage;
