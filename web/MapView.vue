<script setup lang="ts">
import {computed, ref} from "vue";
import type {CanonReads} from "../shared/host";
import type {PlotAuthorClient} from "./author";
import type {RelationDrafts} from "./relation-drafts";
import type {ContentMapNode, ContentMapTarget} from "./content-map";
import RelationMap from "./components/RelationMap.vue";
import {usePlotText} from "./text";

const props = defineProps<{
    reads: CanonReads;
    client: PlotAuthorClient;
    getDrafts: () => RelationDrafts;
    open: (target: ContentMapTarget) => Promise<boolean>;
}>();
const text = usePlotText();
const failure = ref(false);
const listing = props.reads.useRead("chapters", () => ({}));
const chapters = computed(() => new Map((listing.value?.data?.items ?? []).map(chapter => [chapter.id, {
    id: chapter.id,
    chapter: String(chapter.index),
    label: chapter.title ?? "",
    target: {kind: "chapter", id: chapter.id},
} satisfies ContentMapNode])));

async function open(target: ContentMapTarget) {
    failure.value = !await props.open(target);
}
</script>
<template>
    <section class="map-view">
        <p v-if="failure" role="alert">{{ text('map.openFailed') }}</p>
        <RelationMap :reads="reads" :client="client" :chapters="chapters" :get-drafts="getDrafts" @open="open" />
    </section>
</template>
<style scoped>
.map-view { display:flex; flex-direction:column; min-width:0; min-height:0; height:100%; overflow:auto; padding:8px; box-sizing:border-box; }
</style>
