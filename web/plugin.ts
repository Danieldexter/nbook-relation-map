import {defineComponent, h} from "vue";
import {defineServiceKey} from "@notnotype/nb-plugin-sdk";
import {command, commandServiceKey} from "@notnotype/nb-plugin-sdk/commands";
import {storageKey} from "@notnotype/nb-plugin-sdk/storage";
import {view} from "@notnotype/nb-plugin-sdk/workbench";
import {plugin, plotAuthor, relationService} from "../shared/contracts";
import {filesKey, readsKey} from "../shared/host";
import type {Result} from "../shared/host";
import type {PlotAuthorClient} from "./author";
import type {ContentMapTarget} from "./content-map";
import {createRelationDrafts} from "./relation-drafts";
import {createIdeaBoard} from "./idea-board";
import {createDraftMigration} from "./draft-migration";

function result<T>(raw: {ok: true; value: T} | {ok: false; code: string; detail?: unknown}): Result<T> {
    if (raw.ok) return raw;
    const {detail} = raw;
    const code = detail && typeof detail === "object" && "code" in detail && typeof detail.code === "string" ? detail.code : raw.code;
    return {ok: false, failure: {code}};
}

const map = view(plugin, {name: "map", icon: "i-lucide-git-fork", load: () => import("./MapView.vue")});
const openMap = command(plugin, {name: "open-map", description: "Open the project content map.", effect: "write", expose: {agent: "never"}});
const pageId = "danieldexter.relation-map.content";
const legacyExport = "nbook.plot.export-map-drafts";
const windowKey = defineServiceKey<{project: {id: string} | null}>("nbook/window-project");
export const browserPlugin = plugin.definition([plugin.entry({
    location: "browser", activationEvents: ["onStartup"],
    dependencies: [{key: readsKey}, {key: storageKey}, {key: filesKey}, {key: commandServiceKey}, {key: windowKey}],
    contributions: {map, openMap},
    rawContributions: [{capability: "editor.pages", id: pageId, declaration: {icon: "i-lucide-git-fork"}}],
    activate(context) {
        const reads = context.services.require(readsKey);
        const files = context.services.require(filesKey);
        const commands = context.services.require(commandServiceKey);
        const storage = context.services.require(storageKey);
        const project = context.services.require(windowKey).project?.id;
        const remote = context.remote.use(relationService);
        const author = context.remote.use(plotAuthor);
        const client: PlotAuthorClient = {
            plotLines: async input => result(await author.plotLines(input)),
            relationMap: async input => result(await remote.relationMap(input)),
            relationGraph: async input => result(await remote.relationGraph(input)),
        };
        let drafts: ReturnType<typeof createRelationDrafts> | undefined;
        let ideas: ReturnType<typeof createIdeaBoard> | undefined;
        const getRelations = () => drafts ??= createRelationDrafts(storage);
        const getIdeas = () => ideas ??= createIdeaBoard(storage);
        context.onStop(async () => { await Promise.all([drafts?.flushPending(), ideas?.flushPending()]); });
        const openPage = () => commands.execute("nbook.editor.open-page", {id: pageId});
        async function open(target: ContentMapTarget) {
            return target.kind === "change"
                ? (await commands.execute("nbook.canon.open-change", {id: target.id})).ok
                : (await commands.execute("nbook.editor.open", {address: target.address, mode: "permanent"})).ok;
        }
        // 查询旧命令要等所有插件都已激活，旧版提供者也可能不存在。
        const props = () => ({reads, files, client, getRelations, getIdeas, open, openPage: async () => (await openPage()).ok,
            migration: project && commands.get(legacyExport).ok ? createDraftMigration(storage, project, async () => {
                const r = await commands.execute(legacyExport, {});
                if (!r.ok) throw new Error(r.code);
                return r.value;
            }, () => !ideas?.dirty.value && !drafts?.dirty.value) : undefined});
        const page = {load: async () => {
            const View = (await import("./MapView.vue")).default;
            return defineComponent({inheritAttrs: false, setup() { const model = props(); return () => h(View, {...model, central: true}); }});
        }};
        return {contributions: {map: map.implement(props), openMap: openMap.implement(openPage)}, rawContributions: {"editor.pages": {[pageId]: page}}};
    },
})]);
