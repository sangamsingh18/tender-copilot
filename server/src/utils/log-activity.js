import { ActivityLog } from '../models/activity-log.model.js';

/**
 * Writes an audit entry. Failures are logged but never break the request.
 */
export async function logActivity({ actor, action, entityType, entityId, description, req }) {
  try {
    await ActivityLog.create({
      actor: actor?._id ?? null,
      actorEmail: actor?.email ?? 'system',
      actorRole: actor?.role ?? '',
      action,
      entityType: entityType ?? '',
      entityId: entityId ? String(entityId) : '',
      description: description ?? '',
      ip: req?.ip ?? '',
      userAgent: req?.get?.('user-agent')?.slice(0, 300) ?? '',
    });
  } catch (err) {
    console.warn(`[activity] failed to record "${action}": ${err.message}`);
  }
}
