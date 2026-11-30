import {instantiateConversationTemplate} from './template-engine.js';
import {instantiateExtendedTemplate} from './extended-templates.js';
import type {CompiledCue} from './score-compiler.js';
export interface ConversationPlan {
 family:string;slots:readonly string[];
 arrival:{version:1;cues:readonly CompiledCue[];durationMs:number};
 discovery:readonly {slot:string;group:number;property:CompiledCue['property']}[];
 reducedMotion:boolean;groupCount:number;
}
export function instantiateConversationPlan(input:unknown):ConversationPlan{
 const family=typeof input==='object'&&input!==null&&'family' in input?input.family:undefined;
 return family==='editorial'||family==='tree'?instantiateConversationTemplate(input):instantiateExtendedTemplate(input);
}
