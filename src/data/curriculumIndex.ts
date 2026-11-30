import type { ConceptNode, GameProgressState } from '../types/curriculum';
import { CURRICULUM_PART_1 } from './curriculumPart1';
import { CURRICULUM_PART_2 } from './curriculumPart2';

export const ALL_CONCEPTS: ConceptNode[] = [...CURRICULUM_PART_1, ...CURRICULUM_PART_2];

export const CONCEPT_BY_ID: Record<string, ConceptNode> = Object.fromEntries(
  ALL_CONCEPTS.map((c) => [c.id, c])
);

/** Return direct downstream concepts that depend on conceptId */
export function getDirectUnlocks(conceptId: string): ConceptNode[] {
  return ALL_CONCEPTS.filter((c) => c.prerequisites.includes(conceptId));
}

/** Return ALL ancestor prerequisite IDs (transitive closure upstream) */
export function getAllAncestors(conceptId: string): Set<string> {
  const visited = new Set<string>();
  const stack = [...(CONCEPT_BY_ID[conceptId]?.prerequisites ?? [])];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (!visited.has(id)) {
      visited.add(id);
      const node = CONCEPT_BY_ID[id];
      if (node) {
        node.prerequisites.forEach((p) => stack.push(p));
      }
    }
  }
  return visited;
}

/** Return ALL descendant concept IDs (transitive closure downstream) */
export function getAllDescendants(conceptId: string): Set<string> {
  const visited = new Set<string>();
  const stack = getDirectUnlocks(conceptId).map((c) => c.id);
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (!visited.has(id)) {
      visited.add(id);
      getDirectUnlocks(id).forEach((d) => stack.push(d.id));
    }
  }
  return visited;
}

/** Return bidirectional cross-domain conceptual links touching conceptId */
export function getAllCrossLinks(conceptId: string): { node: ConceptNode; relation: string; direction: 'out' | 'in' }[] {
  const results: { node: ConceptNode; relation: string; direction: 'out' | 'in' }[] = [];
  const current = CONCEPT_BY_ID[conceptId];
  if (current) {
    for (const link of current.crossLinks) {
      const target = CONCEPT_BY_ID[link.targetId];
      if (target) {
        results.push({ node: target, relation: link.relation, direction: 'out' });
      }
    }
  }
  for (const other of ALL_CONCEPTS) {
    if (other.id === conceptId) continue;
    for (const link of other.crossLinks) {
      if (link.targetId === conceptId) {
        results.push({ node: other, relation: link.relation, direction: 'in' });
      }
    }
  }
  return results;
}

/** Check if a concept is unlocked under current progress (Explorer Mode unlocks all) */
export function isConceptUnlocked(conceptId: string, progress: GameProgressState): boolean {
  if (progress.explorerMode) return true;
  const node = CONCEPT_BY_ID[conceptId];
  if (!node) return false;
  if (node.prerequisites.length === 0) return true;
  return node.prerequisites.every((pid) => (progress.concepts[pid]?.stars ?? 0) >= 1);
}

/** Recommend up to 3 optimal next concepts whose prerequisites are met */
export function getRecommendedNextConcepts(progress: GameProgressState): ConceptNode[] {
  const unmastered = ALL_CONCEPTS.filter((c) => (progress.concepts[c.id]?.stars ?? 0) < 3);
  const ready = unmastered.filter((c) =>
    c.prerequisites.every((pid) => (progress.concepts[pid]?.stars ?? 0) >= 1)
  );
  if (ready.length > 0) return ready.slice(0, 3);
  return unmastered.slice(0, 3);
}
