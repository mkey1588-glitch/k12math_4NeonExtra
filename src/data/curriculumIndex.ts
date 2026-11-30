import type { ConceptNode, GameProgressState } from '../types/curriculum';
import { getConceptAssessedStars } from '../domain/progressEngine';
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
export function getAllCrossLinks(
  conceptId: string
): { node: ConceptNode; relation: string; direction: 'out' | 'in' }[] {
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

/** Strictly evaluates whether all prerequisite mastery gates are satisfied via verified assessed stars. */
export function arePrerequisitesMet(conceptId: string, progress: GameProgressState): boolean {
  const node = CONCEPT_BY_ID[conceptId];
  if (!node) return false;
  if (node.prerequisites.length === 0) return true;
  return node.prerequisites.every((pid) => getConceptAssessedStars(progress, pid) >= 1);
}

/** Check if a concept can be opened under current navigation mode (Explorer Mode unlocks browsing; Campaign enforces prerequisite gates). */
export function isConceptUnlocked(conceptId: string, progress: GameProgressState): boolean {
  if (progress.explorerMode) return true;
  return arePrerequisitesMet(conceptId, progress);
}

/** Recommend up to 3 optimal next concepts whose assessed mastery prerequisites are met. */
export function getRecommendedNextConcepts(progress: GameProgressState): ConceptNode[] {
  const unmastered = ALL_CONCEPTS.filter((c) => getConceptAssessedStars(progress, c.id) < 3);
  const ready = unmastered.filter((c) => arePrerequisitesMet(c.id, progress));
  if (ready.length > 0) return ready.slice(0, 3);
  return unmastered.slice(0, 3);
}
