import {Type} from "typebox";
import type {Static} from "typebox";
import {defineRecord} from "@notnotype/nb-plugin-sdk/storage";
import type {StorageService} from "@notnotype/nb-plugin-sdk/storage";
import {createProjectDraft} from "./project-draft";

// 自拟节点使用 local: 前缀。世界引擎节点只存引用与当时显示的名字，不写入设定。
const entity = Type.Object({id: Type.String(), name: Type.String(), kind: Type.Union([Type.Literal("person"), Type.Literal("organization"), Type.Literal("line")])});
const endpoint = Type.Object({...entity.properties, kind: Type.Union([entity.properties.kind, Type.Literal("event"), Type.Literal("plan"), Type.Literal("chapter"), Type.Literal("note")])});
export const relationSchema = Type.Object({
    roots: Type.Array(entity),
    edges: Type.Array(Type.Object({id: Type.String(), from: endpoint, to: endpoint, label: Type.String()})),
    notes: Type.Array(Type.Object({id: Type.String(), owner: Type.String(), text: Type.String()})),
});
export type Drafts = Static<typeof relationSchema>;
export type DraftRoot = Static<typeof entity>;
export const relationRecord = defineRecord({key: "relation-drafts", scope: "project", locality: "shared", version: 1, maxBytes: 1024 * 1024, schema: relationSchema});
export function validDrafts(data: Drafts): boolean {
    const ids = [...data.roots, ...data.edges, ...data.notes].map(item => item.id);
    return new Set(ids).size === ids.length && data.roots.every(item => item.id.startsWith("local:"));
}
export function createRelationDrafts(storage: StorageService) {
    return createProjectDraft<Drafts>(storage, relationRecord, () => ({roots: [], edges: [], notes: []}), validDrafts);
}
export type RelationDrafts = ReturnType<typeof createRelationDrafts>;
