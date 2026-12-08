<script setup lang="ts">
import {ref} from "vue";
import {Button} from "@notnotype/nb-plugin-sdk/components";
import type {CanonReads, FilesService} from "../shared/host";
import type {PlotAuthorClient} from "./author";
import type {RelationDrafts} from "./relation-drafts";
import type {IdeaBoard} from "./idea-board";
import type {ContentMapTarget} from "./content-map";
import type {DraftMigration} from "./draft-migration";
import ContentMapPage from "./components/ContentMapPage.vue";
import MigrationPanel from "./components/MigrationPanel.vue";
import {usePlotText} from "./text";

const props = defineProps<{
    reads: CanonReads; files: FilesService; client: PlotAuthorClient;
    getRelations: () => RelationDrafts; getIdeas: () => IdeaBoard;
    open(target: ContentMapTarget): Promise<boolean>;
    openPage(): Promise<boolean>; central?: boolean; migration?: DraftMigration;
}>();
const text = usePlotText();
const migrationOpen = ref(false);
const pageFailed = ref(false);
async function showEditorPage() {
    pageFailed.value = !await props.openPage();
}
</script>
<template>
    <ContentMapPage data-plugin-map :reads="reads" :files="files" :client="client" :get-relations="getRelations" :get-ideas="getIdeas" :open="open" :initial-mode="central ? 'chapters' : 'relations'">
        <template #actions>
            <Button v-if="!central" size="sm" variant="ghost" @click="showEditorPage">{{ text('map.openPage') }}</Button>
            <Button v-if="migration" size="sm" variant="ghost" :aria-expanded="migrationOpen" @click="migrationOpen = !migrationOpen">{{ text('map.importDrafts') }}</Button>
            <p v-if="pageFailed" role="alert">{{ text('map.openFailed') }}</p>
            <MigrationPanel v-if="migrationOpen && migration" :migration="migration" />
        </template>
    </ContentMapPage>
</template>
