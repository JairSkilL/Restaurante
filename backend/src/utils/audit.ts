import { AuditLog } from '../models/AuditLog';

// Registro de auditoría: nunca interrumpe la operación principal
export function audit(
  userId: string | undefined,
  action: string,
  entity: string,
  entityId: unknown,
  changes?: unknown,
) {
  AuditLog.create({
    userId,
    action,
    entity,
    entityId: entityId === undefined ? undefined : String(entityId),
    changes,
  }).catch((error) => console.error('No se pudo registrar la auditoría:', error));
}
