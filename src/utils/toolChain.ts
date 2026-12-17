import { useEffect, useRef } from 'react';
import { ToolId } from '../types/tools';

export interface StagedToolPayload {
  files: File[];
  sourceLabel: string;
  createdAt: number;
}

export const CHAIN_OPEN_EVENT = 'bitsflow:chain-open';

const MAX_STAGED_AGE_MS = 5 * 60 * 1000;
const stagedByTool = new Map<ToolId, StagedToolPayload>();

/**
 * Stages files strictly in memory (never persisted to storage) for handoff
 * into another BitsFlow tool workspace.
 */
export function stageFilesForTool(
  targetToolId: ToolId,
  files: File[],
  sourceLabel: string,
): void {
  if (!files.length) return;
  stagedByTool.set(targetToolId, {
    files,
    sourceLabel,
    createdAt: Date.now(),
  });
}

/**
 * Reads and clears any staged in-memory files waiting for `toolId`.
 */
export function consumeStagedFiles(toolId: ToolId): StagedToolPayload | null {
  const payload = stagedByTool.get(toolId);
  if (!payload) return null;
  stagedByTool.delete(toolId);
  if (Date.now() - payload.createdAt > MAX_STAGED_AGE_MS) {
    return null;
  }
  return payload;
}

/**
 * Clears all staged in-memory files (useful in tests or privacy resets).
 */
export function clearStagedFiles(): void {
  stagedByTool.clear();
}

/**
 * Stages output files and navigates directly to `targetToolId` without forcing
 * the user to re-upload files.
 */
export function openChainedTool(
  targetToolId: ToolId,
  files: File[],
  sourceLabel: string,
): void {
  if (!files.length) return;
  stageFilesForTool(targetToolId, files, sourceLabel);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<{ targetToolId: ToolId }>(CHAIN_OPEN_EVENT, {
        detail: { targetToolId },
      }),
    );
  }
}

/**
 * Consumes staged chained files once upon tool mount and loads them into the
 * active workspace.
 */
export function useStagedToolFiles(
  toolId: ToolId,
  onFiles: (files: File[], sourceLabel: string) => void | Promise<void>,
): void {
  const handlerRef = useRef(onFiles);
  handlerRef.current = onFiles;

  useEffect(() => {
    const staged = consumeStagedFiles(toolId);
    if (!staged || !staged.files.length) return;
    void handlerRef.current(staged.files, staged.sourceLabel);
  }, [toolId]);
}
