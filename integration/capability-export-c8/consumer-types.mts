import {createCandidatePackage,createTypographyCandidatePackage,createGraphicsCandidatePackage,createVisualCandidatePackage,packageIdentity,ids} from '@agntia/motion/c8';
import {validateCapabilityPackage,type CapabilityPackage,type CapabilityExecutionContext} from './upstream/capability-package.ts';
const raw:unknown={...packageIdentity,origin:'synthetic-type-fixture',capabilities:[]};
export function bindCandidate(manifest:unknown):CapabilityPackage {
 return createCandidatePackage(manifest,validateCapabilityPackage);
}
export async function executeTyped(p:CapabilityPackage,ctx:CapabilityExecutionContext){
 const result=await p.executors[ids[0]]({},ctx);
 return result.output;
}
void raw;

export function bindTypographyCandidate(manifest:unknown):CapabilityPackage {
 return createTypographyCandidatePackage(manifest,validateCapabilityPackage);
}

export function bindGraphicsCandidate(manifest:unknown):CapabilityPackage {
 return createGraphicsCandidatePackage(manifest,validateCapabilityPackage);
}

export function bindVisualCandidate(manifest:unknown):CapabilityPackage {
 return createVisualCandidatePackage(manifest,validateCapabilityPackage);
}
