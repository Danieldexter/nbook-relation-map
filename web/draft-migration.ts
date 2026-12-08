import {Type} from "typebox";
import {Check, Equal} from "typebox/value";
import type {Static} from "typebox";
import type {RecordDefinition, StorageService} from "@notnotype/nb-plugin-sdk/storage";
import {boardSchema, ideaRecord, validGraph} from "./idea-board";
import {relationSchema, relationRecord, validDrafts} from "./relation-drafts";

const sourceSchema = Type.Object({
    version: Type.Literal(1), project: Type.String(),
    board: Type.Union([Type.Null(), Type.Object({revision: Type.String(), value: boardSchema})]),
    graph: Type.Union([Type.Null(), Type.Object({revision: Type.String(), value: relationSchema})]),
});
type Source = Static<typeof sourceSchema>;
type Plan = {state: "empty" | "same" | "conflict" | "copy"; sourceCount: number; targetCount: number; revision: string | null};
export type Preview = {source: Source; board: Plan; graph: Plan};

export function createDraftMigration(storage: StorageService, project: string, exportSaved: () => Promise<unknown>, isClean: () => boolean) {
    async function inspect<T>(def: RecordDefinition<T>, source: {value: T} | null, count: (value: T) => number): Promise<Plan> {
        const opened = await storage.open(def);
        if (!opened.ok) throw new Error(opened.code);
        const target = await opened.handle.read();
        if (target.status !== "ok" && target.status !== "missing") throw new Error(target.status);
        const state = source === null ? "empty" : target.status === "missing" ? "copy" : Equal(source.value, target.value) ? "same" : "conflict";
        return {state, sourceCount: source ? count(source.value) : 0, targetCount: target.status === "ok" ? count(target.value) : 0, revision: target.revision};
    }
    async function preview(): Promise<Preview> {
        if (!isClean()) throw new Error("unsaved-drafts");
        const source = await exportSaved();
        if (!Check(sourceSchema, source) || source.project !== project || (source.board && !validGraph(source.board.value)) ||
            (source.graph && !validDrafts(source.graph.value))) throw new Error("invalid-source");
        const board = await inspect(ideaRecord, source.board, b => b.cards.length + b.links.length);
        const graph = await inspect(relationRecord, source.graph, d => d.roots.length + d.notes.length + d.edges.length);
        return {source, board, graph};
    }
    async function copy<T>(def: RecordDefinition<T>, source: {value: T} | null, plan: Plan) {
        if (!source || plan.state !== "copy") return;
        if (!isClean()) throw new Error("unsaved-drafts");
        const opened = await storage.open(def);
        if (!opened.ok) throw new Error(opened.code);
        const result = await opened.handle.save(source.value, {expect: plan.revision});
        if (!result.ok) throw new Error(result.code);
    }
    async function apply(previous: Preview) {
        const current = await preview();
        if (!Equal(previous, current)) throw new Error("preview-changed");
        if (current.board.state === "conflict" || current.graph.state === "conflict") throw new Error("conflict");
        // 两份记录分别条件写入。第二份失败时，重新预览会识别第一份已经相同。
        await copy(ideaRecord, current.source.board, current.board);
        await copy(relationRecord, current.source.graph, current.graph);
        return preview();
    }
    return {preview, apply};
}
export type DraftMigration = ReturnType<typeof createDraftMigration>;
