import type { FlowStep, GuideSection } from "./content";

type CanOpen = (href?: string) => boolean;

/**
 * The guide sections a user can act on: a section shows when the user can
 * open one of its own pages (under `/<section id>`; links to other modules
 * do not count), and only the steps the user can open (plus steps with no
 * page) are kept. Prerequisites stay listed, since the user still
 * needs them, but are marked `locked` when the user cannot open them.
 */
export function visibleSections(
  sections: GuideSection[],
  canOpen: CanOpen,
): GuideSection[] {
  return sections
    .filter((s) =>
      s.steps.some(
        (step) => step.href?.startsWith(`/${s.id}`) && canOpen(step.href),
      ),
    )
    .map((s) => ({
      ...s,
      steps: s.steps.filter((step) => !step.href || canOpen(step.href)),
      needs: s.needs.map((need) =>
        canOpen(need.href) ? need : { ...need, locked: true },
      ),
    }));
}

/** Flow-map steps whose page the user can open and whose section shows. */
export function visibleFlow(
  flow: FlowStep[],
  sectionIds: Set<string>,
  canOpen: CanOpen,
): FlowStep[] {
  return flow.filter(
    (step) =>
      canOpen(step.href) &&
      (step.section === "setup" || sectionIds.has(step.section)),
  );
}
