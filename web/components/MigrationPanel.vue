<script setup lang="ts">
import {computed, onMounted, ref, shallowRef} from "vue";
import {Button} from "@notnotype/nb-plugin-sdk/components";
import type {DraftMigration, Preview} from "../draft-migration";
import {usePlotText} from "../text";
const {migration} = defineProps<{migration: DraftMigration}>();
const text = usePlotText();
const data = shallowRef<Preview>();
const busy = ref(false);
const error = ref("");
const kinds = ["board", "graph"] as const;
const canCopy = computed(() => {
    const preview = data.value;
    if (!preview) return false;
    const states = kinds.map(kind => preview[kind].state);
    return states.includes("copy") && !states.includes("conflict");
});
async function refresh(apply = false) {
    if (busy.value) return;
    busy.value = true;
    error.value = "";
    try { data.value = apply && data.value ? await migration.apply(data.value) : await migration.preview(); }
    catch (e) { error.value = e instanceof Error ? e.message : String(e); data.value = undefined; }
    finally { busy.value = false; }
}
onMounted(() => refresh());
</script>
<template>
    <section class="migration" data-map-migration>
        <p>{{ text('migration.intro') }}</p>
        <template v-if="data">
            <p v-for="key in kinds" :key="key">{{ text(`migration.${key}`) }} · {{ text('migration.counts', {source: data[key].sourceCount, target: data[key].targetCount}) }} · {{ text(`migration.${data[key].state}`) }}</p>
        </template>
        <p v-if="error" role="alert">{{ text('migration.failed') }} ({{ error }})</p>
        <Button size="sm" variant="ghost" :disabled="busy" @click="refresh()">{{ text('page.retry') }}</Button>
        <Button size="sm" :disabled="busy || !canCopy" @click="refresh(true)">{{ text('migration.apply') }}</Button>
    </section>
</template>
<style scoped>.migration { flex-basis: 100%; padding: var(--space-3); border: 1px solid var(--divider); }</style>
