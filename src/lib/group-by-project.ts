export interface ProjectGroup<T> {
  projectId: string;
  projectName: string;
  projectCode?: string;
  items: T[];
}

export function groupByProject<
  T extends { projectId: string; projectName: string; projectCode?: string },
>(items: T[]): ProjectGroup<T>[] {
  const map = new Map<string, ProjectGroup<T>>();
  for (const item of items) {
    const key = item.projectId || item.projectName || "unassigned";
    const existing = map.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      map.set(key, {
        projectId: item.projectId,
        projectName: item.projectName || "Unnamed Project",
        projectCode: item.projectCode,
        items: [item],
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.projectName.localeCompare(b.projectName));
}
