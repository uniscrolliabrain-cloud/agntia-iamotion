import {prepareGraphicsText} from '../text.js';
import {compileEditorialMotion, EditorialMotionSpec, sampleEditorial, type EditorialPlan} from '../editorial-motion.js';
const Profile=EditorialMotionSpec.omit({groups:true});
/** A full semantic text stays visible, independent of decorative geometry. */
export function compileReadableEditorialBatch(text:unknown, profile:unknown, requestedGroups=3) {
 if(!Number.isSafeInteger(requestedGroups)||requestedGroups<1||requestedGroups>5)throw Error('INVALID_EDITORIAL_GROUP_COUNT');
 const source=prepareGraphicsText(text);if(!source.ok)throw Error(source.code);
 const p=Profile.parse(profile);
 const n=Math.min(requestedGroups,source.graphemes.length);
 const groups=Array.from({length:n},(_,i)=>({
   start:source.graphemes[Math.floor(i*source.graphemes.length/n)].start,
   end:source.graphemes[Math.floor((i+1)*source.graphemes.length/n)-1].end
 }));
 return compileEditorialMotion(source.text,{...p,groups});
}
/** The ornament samples contain no text; they are never styles for semantic text. */
export function sampleReadableEditorialBatch(plan:EditorialPlan,ms:number,reduced=false){
 const samples=sampleEditorial(plan,ms,reduced);
 return {
   semantic:{text:plan.text.sourceText,locale:plan.text.locale,direction:plan.text.direction,writingMode:plan.text.writingMode,spans:plan.text.spans.map(s=>({...s}))},
   ornaments:reduced?[]:samples.map(({text:_,...pose},i)=>({range:{...plan.spec.groups[i]},...pose})),
 };
}
