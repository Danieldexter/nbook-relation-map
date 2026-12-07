export type ContentMapTarget = {kind:"chapter"; id:string} | {kind:"change"; id:string};
export interface ContentMapNode {id:string; chapter?:string; label:string; target?:ContentMapTarget}
