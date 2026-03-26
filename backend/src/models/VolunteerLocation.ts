// src/models/VolunteerLocation.ts
import { Schema, model, Document } from 'mongoose';

export interface IVolunteerLocation extends Document {
  volunteerId: string; // reference to Volunteer (User) document
  lat: number;
  lng: number;
  timestamp: Date;
}

const VolunteerLocationSchema = new Schema<IVolunteerLocation>({
  volunteerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  lat: { type: Number, required: true },
  lng: { type: Number, required: true },
  timestamp: { type: Date, default: Date.now },
});

export default model<IVolunteerLocation>('VolunteerLocation', VolunteerLocationSchema);
