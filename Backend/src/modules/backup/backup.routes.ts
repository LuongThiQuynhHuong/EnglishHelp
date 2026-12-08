import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import { Router, type RequestHandler } from 'express';

import { BACKUP_RECORD_COUNT_HEADER, BACKUP_UPLOAD_FIELD } from '../../config/constants.js';
import { missingFileError } from '../../middleware/fileUpload.js';
import { getUserId } from '../../shared/http/currentUser.js';
import { sendData } from '../../shared/http/response.js';

import type { BackupService } from './backup.service.js';

/**
 * /api/v1/backup — contract in Backend/AI/Features/backup.md. The handlers only translate
 * between HTTP and the service (download headers, multipart file), so they live here.
 */
export function createBackupRouter(service: BackupService, fileUpload: RequestHandler): Router {
  const router = Router();

  router.get('/export', async (_req, res) => {
    const backup = await service.exportBackup(getUserId(res));
    res.set({
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${backup.fileName}"`,
      [BACKUP_RECORD_COUNT_HEADER]: String(backup.recordCount),
      // A backup is a snapshot; never serve a cached one.
      'Cache-Control': 'no-store',
    });
    // Streams with backpressure. If reading an image fails midway, the connection is closed
    // and the browser reports a failed download instead of saving a truncated backup.
    await pipeline(Readable.from(backup.chunks), res);
  });

  router.post('/import', fileUpload, async (req, res) => {
    const file = req.file;
    if (file === undefined) throw missingFileError(BACKUP_UPLOAD_FIELD);
    sendData(res, await service.importBackup(getUserId(res), file.buffer));
  });

  return router;
}
