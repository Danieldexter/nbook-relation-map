import {definePlugin, defineRemoteService, remoteService} from "@notnotype/nb-plugin-sdk";
import {Type} from "typebox";
import type {Static} from "typebox";

export const plugin = definePlugin({id:"danieldexter.relation-map", version:"0.3.0", locations:["browser","project"]});
const text = Type.String();
export const plotAuthor = defineRemoteService({id: "nbook.plot/author", version: 1, provider: "project", callers: ["browser"], events: {}, methods: {
    plotLines: {input: Type.Object({}), output: Type.Object({items: Type.Array(text), names: Type.Record(text, Type.Object({name: text}))}), effect: "read", errors: {plot: Type.Object({code: text})}},
}});
const kind = Type.Union([Type.Literal("person"),Type.Literal("organization"),Type.Literal("line"),Type.Literal("event"),Type.Literal("plan"),Type.Literal("chapter"),Type.Literal("note")]);
const via = Type.Union([Type.Literal("named"),Type.Literal("event"),Type.Literal("line"),Type.Literal("participant"),Type.Literal("placed"),Type.Literal("told")]);
const entity = Type.Object({id:text,name:text,kind});
const row = Type.Object({node:entity,via:Type.Optional(via),label:Type.Optional(text),incoming:Type.Optional(Type.Boolean())});
const edge = Type.Object({from:text,to:text,via:Type.Union([via,Type.Literal("idea"),Type.Literal("causes"),Type.Literal("related")]),label:Type.Optional(text)});
const item = Type.Union([Type.Object({node:entity}),Type.Object({edge})]);
const meta = {version:Type.Number(),inputDigest:text,cursor:Type.Optional(text)};
const paging = {cursor:Type.Optional(Type.String({maxLength:160})),limit:Type.Integer({minimum:1,maximum:200})};
export const graphInput = Type.Object(paging,{additionalProperties:false});
export const rowsInput = Type.Object({...paging,parent:Type.Optional(text),query:Type.Optional(text)},{additionalProperties:false});
export type GraphInput = Static<typeof graphInput>;
export type RowsInput = Static<typeof rowsInput>;
const errors = {map: Type.Object({code:text})};
export const relationService = remoteService(plugin,{name:"relations",version:1,provider:"project",callers:["browser"],methods:{
    relationMap:{input:rowsInput,output:Type.Object({...meta,items:Type.Array(row)}),effect:"read",errors},
    relationGraph:{input:graphInput,output:Type.Object({...meta,items:Type.Array(item)}),effect:"read",errors},
},events:{}});
