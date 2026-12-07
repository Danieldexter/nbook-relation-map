import {commandServiceKey} from "@notnotype/nb-plugin-sdk/commands";
import {storageKey} from "@notnotype/nb-plugin-sdk/storage";
import {view} from "@notnotype/nb-plugin-sdk/workbench";
import {plugin, relationService} from "../shared/contracts";
import {filesKey, readsKey} from "../shared/host";
import type {Result} from "../shared/host";
import type {PlotAuthorClient} from "./author";
import type {ContentMapTarget} from "./content-map";
import {createRelationDrafts} from "./relation-drafts";

function result<T>(raw: {ok: true; value: T} | {ok: false; code: string; detail?: unknown}): Result<T> {
    if (raw.ok) return raw;
    const {detail} = raw;
    const code = detail && typeof detail === "object" && "code" in detail && typeof detail.code === "string" ? detail.code : raw.code;
    return {ok: false, failure: {code}};
}

const map = view(plugin, {name: "map", icon: "i-lucide-git-fork", load: () => import("./MapView.vue")});
export const browserPlugin = plugin.definition([plugin.entry({
    location: "browser",
    activationEvents: ["onStartup"],
    dependencies: [{key: readsKey}, {key: storageKey}, {key: filesKey}, {key: commandServiceKey}],
    contributions: {map},
    activate(context) {
        const reads = context.services.require(readsKey);
        const files = context.services.require(filesKey);
        const commands = context.services.require(commandServiceKey);
        const storage = context.services.require(storageKey);
        const remote = context.remote.use(relationService);
        const client: PlotAuthorClient = {
            relationMap: async input => result(await remote.relationMap(input)),
            relationGraph: async input => result(await remote.relationGraph(input)),
        };
        let drafts: ReturnType<typeof createRelationDrafts> | undefined;
        const getDrafts = () => drafts ??= createRelationDrafts(storage);
        context.onStop(async () => { await drafts?.flushPending(); });

        async function open(target: ContentMapTarget) {
            if (target.kind === "change") return (await commands.execute("nbook.canon.open-change", {id: target.id})).ok;
            const directory = "project://manuscripts.binder";
            const listed = await files.list(directory);
            if (!listed.ok) return false;
            const prefix = target.id.padStart(5, "0") + "-";
            const entry = listed.value.entries.find(item => item.kind === "file" && item.name.startsWith(prefix) && item.name.endsWith(".md"));
            if (!entry) return false;
            return (await commands.execute("nbook.editor.open", {address: directory + "/" + entry.name, mode: "permanent"})).ok;
        }
        return {contributions: {map: map.implement(() => ({reads, client, getDrafts, open}))}};
    },
})]);
