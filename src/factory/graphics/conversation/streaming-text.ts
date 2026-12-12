/**
 * Local projection of already-authorized plain text. Not a transport, Markdown
 * parser, runtime buffer or semantic source of truth. Append returned text to
 * the SAME semantic text node (Text.appendData), never interpret it as HTML.
 */
export type TextProjection = {
  append: string; mode: 'grapheme' | 'literal'; pendingUnits: number;
  status: 'open' | 'complete' | 'cancelled';
};
const malformedUtf16 = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u;
// The unicode regex above operates on code points; valid pairs are not matched.
const trailingHigh = /[\uD800-\uDBFF]$/;
export function createConversationTextStream(locale: string, maxTailUnits = 256) {
  if (typeof locale !== 'string' || locale.length < 2 || locale.length > 64 ||
      !Number.isSafeInteger(maxTailUnits) || maxTailUnits < 2 || maxTailUnits > 12000)
    throw Error('INVALID_TEXT_STREAM_CONFIG');
  const segmenter = new Intl.Segmenter(locale, {granularity:'grapheme'});
  let tail = '', next = 0, mode: TextProjection['mode'] = 'grapheme';
  let status: TextProjection['status'] = 'open';
  const open = () => { if(status !== 'open') throw Error('TEXT_STREAM_CLOSED'); };
  const projection = (append: string): TextProjection => ({append, mode, pendingUnits:tail.length,status});
  const literal = (text: string) => { mode='literal';tail='';return projection(text); };
  function append(seq: number, chunk: string): TextProjection {
    open();
    if (!Number.isSafeInteger(seq) || seq !== next || seq >= Number.MAX_SAFE_INTEGER)
      throw Error('TEXT_STREAM_SEQUENCE');
    if (typeof chunk !== 'string' || chunk.length > 12000) throw Error('TEXT_STREAM_CHUNK_LIMIT');
    // Validate before mutating sequence/state; caller handles duplicate and gap recovery.
    if(mode === 'literal'){ next++;return projection(chunk); }
    const source=tail+chunk;
    // A split surrogate could become a combining character, RI or pictograph.
    // Hold it AND the last complete cluster; never finalize the preceding cluster early.
    const high=trailingHigh.test(source)?1:0;
    const complete=source.slice(0,source.length-high);
    if(malformedUtf16.test(complete)){next++;return literal(source);}
    let last=0;
    for(const entry of segmenter.segment(complete)) last=entry.index;
    const pending=source.slice(last);
    next++;
    if(pending.length>maxTailUnits)return literal(source);
    tail=pending;
    return projection(source.slice(0,last));
  }
  return {
    append,
    // A host deadline may request literal output. Disable motion for all later
    // chunks; this is intentionally not a promise of grapheme-stable boundaries.
    flushLiteral(){open();return literal(tail);},
    finish(){open();status='complete';if(malformedUtf16.test(tail))mode='literal';const text=tail;tail='';return projection(text);},
    cancel(){open();status='cancelled';return literal(tail);},
    snapshot(){return {nextSequence:next,mode,pendingUnits:tail.length,status};}
  };
}
