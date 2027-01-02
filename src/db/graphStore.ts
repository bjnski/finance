import {
  deleteField, FieldPath, getDocFromServer, getDocsFromServer, writeBatch, type DocumentSnapshot, type WriteBatch,
} from 'firebase/firestore';
import { firestore } from '@/db/firebase';
import { householdCol, householdDoc } from '@/db/householdRef';
import type { KgEdge, KgNode } from '@/db/types';

// The merchant graph lives in two documents, graph/nodes and graph/edges,
// each a map from id to node or edge. Opening the app reads two documents
// instead of one per shop, alias and link. It used to be one document per
// node (kgNodes) and per edge (kgEdges); those are kept, read-only, as they
// were when copied over.
//
// Writes change single fields of the map (set with mergeFields), so two
// people editing different shops at once don't overwrite each other, and
// they work offline like any other write.
//
// A document holds up to 1 MiB and 40,000 index entries (about two per
// field), which is room for a few thousand shops and aliases.

type Part = 'nodes' | 'edges';
export const graphDoc = (part: Part) => householdDoc('graph', part);

export type NodeData = Omit<KgNode, 'id'>;
export type EdgeData = Omit<KgEdge, 'id'>;

type Entry = { whole: object | null } | { fields: Record<string, unknown> };

/** Graph changes gathered up and written as at most one write per document. */
export class GraphWrite {
  private parts: Record<Part, Map<string, Entry>> = { nodes: new Map(), edges: new Map() };

  putNode(id: string, data: NodeData) { this.parts.nodes.set(id, { whole: data }); }
  deleteNode(id: string) { this.parts.nodes.set(id, { whole: null }); }
  patchNode(id: string, fields: Partial<NodeData>) { this.patch('nodes', id, fields); }
  putEdge(id: string, data: EdgeData) { this.parts.edges.set(id, { whole: data }); }
  deleteEdge(id: string) { this.parts.edges.set(id, { whole: null }); }

  private patch(part: Part, id: string, fields: Record<string, unknown>) {
    const held = this.parts[part].get(id);
    if (held && 'whole' in held) {
      // A patch on a node written whole in the same go changes what's written.
      if (held.whole) this.parts[part].set(id, { whole: { ...held.whole, ...fields } });
      return;
    }
    this.parts[part].set(id, { fields: { ...(held?.fields ?? {}), ...fields } });
  }

  get isEmpty() {
    return this.parts.nodes.size === 0 && this.parts.edges.size === 0;
  }

  /** Adds the writes to a batch: one per document that changes. */
  apply(batch: WriteBatch) {
    for (const part of ['nodes', 'edges'] as const) {
      const entries = this.parts[part];
      if (!entries.size) continue;
      const data: Record<string, unknown> = {};
      const paths: FieldPath[] = [];
      for (const [id, entry] of entries) {
        if ('whole' in entry) {
          data[id] = entry.whole ?? deleteField();
          paths.push(new FieldPath(id));
        } else {
          data[id] = entry.fields;
          for (const field of Object.keys(entry.fields)) paths.push(new FieldPath(id, field));
        }
      }
      batch.set(graphDoc(part), data, { mergeFields: paths });
    }
  }
}

/** Set on graph/nodes once the old collections were copied over. */
export const COPIED_FIELD = 'copiedFromCollections';

/**
 * The nodes or edges in a graph document. Entries without `required` are left
 * out: a change to a node someone deleted meanwhile leaves just that field.
 */
export function readGraphDoc<T extends KgNode | KgEdge>(snap: DocumentSnapshot, required: 'type' | 'rel'): T[] {
  const data = snap.data() ?? {};
  return Object.entries(data)
    .filter(([, value]) => value && typeof value === 'object' && required in value)
    .map(([id, value]) => ({ ...(value as object), id } as T));
}

/** Whether graph/nodes says the old collections were copied over. */
export const graphCopied = (snap: DocumentSnapshot) => snap.get(COPIED_FIELD) === true;

/** Whole-graph contents for the two documents, e.g. from a backup. */
export function setWholeGraph(batch: WriteBatch, nodes: KgNode[], edges: KgEdge[]) {
  const asMap = (list: { id: string }[]) => Object.fromEntries(list.map(({ id, ...rest }) => [id, rest]));
  batch.set(graphDoc('nodes'), { ...asMap(nodes), [COPIED_FIELD]: true });
  batch.set(graphDoc('edges'), asMap(edges));
}

/**
 * Copies the graph from the old one-document-per-node collections into the
 * two graph documents, then marks it done. Only ids the documents don't have
 * yet are copied, so it can't undo a change made since (say, a shop learned
 * offline before the copy ran). Reads the old collections once.
 */
export async function copyOldGraph() {
  // Every reference is made before waiting, so a household switched away
  // from meanwhile gets the copy, not the one open by then.
  const refs = {
    nodes: graphDoc('nodes'), edges: graphDoc('edges'),
    oldNodes: householdCol('kgNodes'), oldEdges: householdCol('kgEdges'),
  };
  const [oldNodes, oldEdges, nodes, edges] = await Promise.all([
    getDocsFromServer(refs.oldNodes), getDocsFromServer(refs.oldEdges),
    getDocFromServer(refs.nodes), getDocFromServer(refs.edges),
  ]);
  const missing = (old: typeof oldNodes, now: DocumentSnapshot) => {
    const data: Record<string, unknown> = {};
    const paths: FieldPath[] = [];
    for (const d of old.docs) {
      if (now.get(new FieldPath(d.id)) !== undefined) continue;
      data[d.id] = d.data();
      paths.push(new FieldPath(d.id));
    }
    return { data, paths };
  };
  const n = missing(oldNodes, nodes);
  const e = missing(oldEdges, edges);
  const batch = writeBatch(firestore);
  batch.set(refs.nodes, { ...n.data, [COPIED_FIELD]: true }, { mergeFields: [...n.paths, new FieldPath(COPIED_FIELD)] });
  batch.set(refs.edges, e.data, { mergeFields: e.paths });
  await batch.commit();
}
