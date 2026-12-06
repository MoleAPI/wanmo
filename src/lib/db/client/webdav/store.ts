import { buildExportFile } from "../data/diagnostics/db-export";
import { importDatabaseBuffer } from "../transfer/transfer";
import { checkSize } from "./snapshot";
import { SyncError } from "./policy";
import type { SnapshotStore } from "./client";

export const browserSnapshotStore: SnapshotStore = {
  async export(media) {
    let built;
    try {
      built = await buildExportFile(
        {
          includeChats: true,
          includeMedia: media,
          includeRequestLogs: false,
          directFromDisk: false,
        },
        true,
      );
      checkSize(built.file.size);
      return await built.file.arrayBuffer();
    } catch (error) {
      throw error instanceof SyncError ? error : new SyncError("storage");
    } finally {
      await built?.cleanup();
    }
  },
  async merge(bytes) {
    checkSize(bytes.byteLength);
    try {
      await importDatabaseBuffer(bytes, "sync");
    } catch (error) {
      throw error instanceof SyncError ? error : new SyncError("storage");
    }
  },
};
