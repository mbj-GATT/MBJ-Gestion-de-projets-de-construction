import { Project } from '../types';

/**
 * Generates the next sequential 5-digit project ID starting from "00130".
 * @param existingProjects List of existing projects to determine the next ID.
 * @returns A 5-digit string ID.
 */
export const generateNextProjectId = (existingProjects: Project[]): string => {
  const START_ID = 130;
  
  // Filter projects that have a 5-digit numeric ID
  const numericIds = existingProjects
    .map(p => p.id)
    .filter(id => /^\d{5}$/.test(id))
    .map(id => parseInt(id, 10));

  if (numericIds.length === 0) {
    return START_ID.toString().padStart(5, '0');
  }

  const maxId = Math.max(...numericIds);
  const nextId = Math.max(maxId + 1, START_ID);
  
  return nextId.toString().padStart(5, '0');
};
