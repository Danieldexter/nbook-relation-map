import {createHash} from "node:crypto";
import {provideRemote} from "@notnotype/nb-plugin-sdk";
import {relationGraph, relationIndex} from "../core/author/relation-map";
import {plugin, relationService} from "../shared/contracts";
import type {RowsInput} from "../shared/contracts";
import {projectKey} from "../shared/host";
import type {CanonReadView, ReadPosition} from "../shared/host";

function failure(code: string) {
    return {ok: false as const, code: "map" as const, detail: {code}};
}

// 翻页时作品可能已被修改。游标只对生成它的快照、视图和搜索条件有效。
function page<T>(view: CanonReadView, records: readonly T[], query: RowsInput, scope: string) {
    const inputDigest = view.stamp.inputDigest;
    const key = JSON.stringify([inputDigest, scope, query.parent, query.query]);
    const prefix = createHash("sha256").update(key).digest("hex") + ".";
    const offset = query.cursor === undefined ? 0 : Number(query.cursor.slice(prefix.length));
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > records.length ||
        (query.cursor !== undefined && query.cursor !== prefix + offset)) {
        return failure("cursor-stale");
    }

    let size = query.limit;
    while (true) {
        const items = records.slice(offset, offset + size);
        const next = offset + items.length;
        const value = {items, inputDigest, version: view.version, ...(next < records.length ? {cursor: prefix + next} : {})};
        if (Buffer.byteLength(JSON.stringify(value), "utf8") <= 192 * 1024) return {ok: true as const, value};
        if (size === 1) return failure("too-large");
        size = Math.max(1, Math.floor(size / 2));
    }
}

export const backendPlugin = plugin.definition([plugin.entry({
    location: "project",
    dependencies: [{key: projectKey}],
    remoteProvides: [relationService],
    activate(context) {
        const world = context.services.require(projectKey);
        async function read<T>(run: (view: CanonReadView, position: ReadPosition) => T) {
            const snapshot = await world.snapshot();
            if ("code" in snapshot) return failure(snapshot.code);
            const base = snapshot.view;
            const chapter = base.chapters.at(-1);
            const position: ReadPosition = chapter === undefined ? {kind: "initial"} : {kind: "chapter", chapter, edge: "end"};
            const line = base.positionLine(position, "actual");
            const view = line === base.line ? base : base.onLine(line, "actual");
            if ("code" in view) return failure(view.code);
            return run(view, position);
        }
        const service = provideRemote(relationService, () => ({
            methods: {
                relationMap: input => read((view, position) => {
                    const index = relationIndex(view, position, "actual", true);
                    const rows = input.parent ? index.branches.get(input.parent) ?? [] : index.roots;
                    const needle = input.query?.trim().toLocaleLowerCase();
                    const matching = needle ? rows.filter(row => row.node.name.toLocaleLowerCase().includes(needle)) : rows;
                    return page(view, matching, input, "tree");
                }),
                relationGraph: input => read((view, position) => page(view, relationGraph(view, position, "actual", true), input, "graph")),
            },
        }));
        return {remote: [service]};
    },
})]);
