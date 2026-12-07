import type {CanonReads} from "../shared/host";
import type {AuthorOutputs, PlotAuthorClient} from "./author";

export function useRelationRows(reads: CanonReads, client: PlotAuthorClient, input: () => {parent?: string; query?: string} | null) {
    return reads.useExternalList<NonNullable<ReturnType<typeof input>>, AuthorOutputs["relationMap"]>(
        "relationMap", input, (args, cursor, limit) => client.relationMap({...args, cursor, limit}), 50,
    );
}
