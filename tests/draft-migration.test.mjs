import {expect, test} from "bun:test";
import {createDraftMigration} from "../web/draft-migration.ts";

const board = {cards: [{id: "b1", text: "桥", x: 4, y: 8, chapters: ["2"]}], links: []};
const graph = {roots: [{kind: "person", id: "local:p1", name: "摆渡人"}], edges: [], notes: []};
const source = {version: 1, project: "book", board: {revision: "6", value: board}, graph: {revision: "8", value: graph}};

// 在第二份记录的保存处注入一次故障；浏览器验收另走真实的插件身份与 SQLite。
function fixture() {
    const records = new Map();
    let revision = 0;
    const storage = {async open(record) {
        return {ok: true, handle: {
            read: async () => records.get(record.key) ?? {status: "missing", revision: null},
            async save(value, {expect: expected}) {
                if (record.key === "relation-drafts" && failNext.delete(record.key)) return {ok: false, code: "busy"};
                if ((records.get(record.key)?.revision ?? null) !== expected) return {ok: false, code: "conflict"};
                const next = String(++revision);
                records.set(record.key, {status: "ok", value: structuredClone(value), revision: next});
                return {ok: true, revision: next};
            },
        }};
    }};
    const failNext = new Set();
    return {storage, records, failNext};
}

test("第二份草稿暂时存不进去时，重试只复制剩余记录", async () => {
    const {storage, records, failNext} = fixture();
    const migration = createDraftMigration(storage, "book", async () => source, () => true);
    failNext.add("relation-drafts");
    await expect(migration.apply(await migration.preview())).rejects.toThrow("busy");
    const first = records.get("idea-board");
    expect(first.value).toEqual(board);
    const retry = await migration.preview();
    expect(retry.board.state).toBe("same");
    expect(retry.graph.state).toBe("copy");
    expect((await migration.apply(retry)).graph.state).toBe("same");
    expect(records.get("idea-board").revision).toBe(first.revision);
    expect(records.get("relation-drafts").value).toEqual(graph);
});

test("预览后其他窗口写入时保留新稿，错误作品的导出也不能写入", async () => {
    const {storage, records} = fixture();
    const migration = createDraftMigration(storage, "book", async () => source, () => true);
    const plan = await migration.preview();
    const fresh = {status: "ok", value: {...board, links: [], cards: []}, revision: "42"};
    records.set("idea-board", fresh);
    await expect(migration.apply(plan)).rejects.toThrow("preview-changed");
    await expect(migration.apply(await migration.preview())).rejects.toThrow("conflict");
    await expect(createDraftMigration(storage, "other", async () => source, () => true).preview()).rejects.toThrow("invalid-source");
    expect(records.size).toBe(1);
    expect(records.get("idea-board")).toEqual(fresh);
});
