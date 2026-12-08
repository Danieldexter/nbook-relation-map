import type {GraphItem, RelationRow} from "../core/author/relation-map";
import type {GraphInput, RowsInput} from "../shared/contracts";
import type {Result, Page} from "../shared/host";
export interface AuthorOutputs {relationGraph:Page<GraphItem>; relationMap:Page<RelationRow>}
export interface PlotAuthorClient {
    plotLines(input: {}): Promise<Result<{items: string[]; names: Record<string, {name: string}>}>>;
    relationGraph(input:GraphInput):Promise<Result<AuthorOutputs["relationGraph"]>>;
    relationMap(input:RowsInput):Promise<Result<AuthorOutputs["relationMap"]>>;
}
