import { getWorkspace, saveWorkspace } from '../services/workspaceService.js';
import { syncLiveDocFromFiles, getRoomLiveState } from '../services/collaborationService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const fetchWorkspace = asyncHandler(async (req, res) => {
  const workspace = await getWorkspace(req.params.roomId, req.user._id);
  const liveState = getRoomLiveState(workspace.roomId.toString());

  res.status(200).json({
    success: true,
    data: {
      workspace: liveState ? { ...workspace.toJSON(), ...liveState } : workspace.toJSON(),
    },
  });
});

export const updateWorkspace = asyncHandler(async (req, res) => {
  const workspace = await saveWorkspace(req.params.roomId, req.user._id, req.body);

  // Keep any active collaboration session aligned if updated externally via REST
  if (!req.body.fromCollaborationSocket) {
    syncLiveDocFromFiles(workspace.roomId.toString(), workspace.files, workspace.activeFile);
  }

  res.status(200).json({
    success: true,
    data: { workspace: workspace.toJSON() },
  });
});

