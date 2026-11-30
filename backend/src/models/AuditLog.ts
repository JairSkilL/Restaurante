import { Schema, model } from 'mongoose';

const auditSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  action: { type: String, required: true },
  entity: { type: String, required: true, index: true },
  entityId: { type: String },
  changes: { type: Schema.Types.Mixed },
  timestamp: { type: Date, default: Date.now, index: true },
});

export const AuditLog = model('AuditLog', auditSchema);
