import {defineServiceKey} from "@notnotype/nb-plugin-sdk";
import type {ComputedRef, Ref} from "vue";

// Structural subsets of the public services in NeuroBook v0.19.2.
// Keep these definitions limited to what the plugin actually consumes.
export type Mode = "actual" | "planned";
export type ReadPosition = {kind: "initial"; line?: string} | {kind: "chapter"; chapter: string; edge: "start" | "end"; line?: string};
interface EntryState {
    appeared: boolean; deleted: boolean; name: string;
    namespaces: Record<string, {type: string; fields: Record<string, {value: unknown}>}>;
}
export interface StoryChange {
    status: string;
    id: string; text: string; nature: string; kind: "written" | "plan";
    patches: readonly unknown[]; involves: readonly string[]; cast?: readonly {as?: string; who?: string}[];
    lines: readonly string[]; at: {kind: string; chapter: string};
    told: readonly {source: string; chapter?: string}[];
}
export interface CanonReadView {
    readonly chapters: readonly string[];
    readonly version: number;
    readonly stamp: {inputDigest: string};
    readonly line: string;
    positionLine(position: ReadPosition, mode: Mode): string;
    onLine(line: string, mode: Mode): CanonReadView | {code: string};
    entries(): readonly {id: string; type: string; deleted: boolean}[];
    entry(id: string, position: ReadPosition, mode: Mode): EntryState | "chapter-not-found" | null;
    changes(filter: {status: "active"; order: "asc"; before?: {position: ReadPosition; mode: Mode}}): readonly StoryChange[];
    outcome(id: string): {applied: boolean} | undefined;
    tellings(filter: {effective: true; until: ReadPosition}): readonly {owner: {id: string; kind: string}; telling: {source: string; chapter?: string}}[];
}
export const projectKey = defineServiceKey<{snapshot(): Promise<{view: CanonReadView} | {code: string}>}>("nbook.canon/project");
export type Result<T> = {ok: true; value: T} | {ok: false; failure: {code: string}};
export interface Page<T> {items: readonly T[]; version: number; inputDigest: string; cursor?: string}
interface ListState<T> {data?: unknown; items: readonly T[]; more: boolean; loading: boolean; stale: boolean; error: {code:string} | null}
export interface CanonReads {
    connection: Readonly<Ref<string>>;
    retry(): void;
    useExternal<I, T>(key: string, input: () => I | null, fetch: (input: I) => Promise<Result<T>>):
        ComputedRef<{data?: T; error: {code: string} | null; loading: boolean} | null>;
    useList(method: "changes", input: () => {filter: {line: string; status: "active"; order: "asc"}} | null, limit: number):
        {state: ComputedRef<ListState<{change: StoryChange}> | null>; more(): void};
    useExternalList<I,P extends Page<unknown>>(key: string, input: () => I | null,
        fetch: (input:I, cursor:string | undefined, limit:number) => Promise<Result<P>>, pageSize:number):
        {state:ComputedRef<ListState<P["items"][number]> | null>; more():void};
    useRead(method: "chapters", input: () => {}): ComputedRef<{data?: {items: readonly {id:string; index:number; title:string | null}[]}} | null>;
    useRead(method: "entry", input: () => {id: string; mode: Mode} | null): ComputedRef<{data?: {view?: {name: string} | null}} | null>;
}
export const readsKey = defineServiceKey<CanonReads>("nbook.canon/reads");
type FilesResult<T> = {ok: true; value: T} | {ok: false; code: string};
type FileEvent = {type: "created" | "changed" | "deleted"; path: string} | {type: "renamed"; path: string; from: string};
export interface FilesService {
    list(address: string): Promise<FilesResult<{entries: readonly {name: string; kind: string}[]}>>;
    read(address: string): Promise<FilesResult<{text: string}>>;
    watch(root: {kind: "local"; scheme: "project"}, listener: (message: {kind: "batch"; events: readonly FileEvent[]} | {kind: "reset"}) => void): () => void;
}
export const filesKey = defineServiceKey<FilesService>("nbook.files/files");
