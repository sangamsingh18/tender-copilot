import { dbState } from '../config/db.js';
import { httpError } from '../utils/http-error.js';

export function requireDatabase(req, res, next) {
  if (!dbState.connected) {
    return next(
      httpError(503, 'Database unavailable. Set MONGODB_URI and restart the API server.')
    );
  }
  return next();
}
