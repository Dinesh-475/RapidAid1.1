// src/models/ActivityLog.ts
import { Schema, model, Document } from 'mongoose';

export type ActorType = 'User' | 'Volunteer' | 'Admin';
export type ActionType =
  | 'sos_sent'
  | 'sos_accepted'
  | 'sos_arrived'
  | 'sos_completed'
  | 'user_created'
  | 'user_deleted'
  | 'volunteer_created'
  | 'volunteer_deleted';

export interface IActivityLog extends Document {
  actor_id: string; // reference to User/Volunteer/Admin
  actor_type: ActorType;
  action: ActionType;
  target_id?: string; // e.g., SOSRequest ID
  lat?: number;
  lng?: number;
  timestamp: Date;
}

const ActivityLogSchema = new Schema<IActivityLog>({
  actor_id: { type: Schema.Types.ObjectId, required: true },
  actor_type: { type: String, enum: ['User', 'Volunteer', 'Admin'], required: true },
  action: { type: String, required: true },
  target_id: { type: Schema.Types.ObjectId },
  lat: { type: Number },
  lng: { type: Number },
  timestamp: { type: Date, default: Date.now },
});

export default model<IActivityLog>('ActivityLog', ActivityLogSchema);
