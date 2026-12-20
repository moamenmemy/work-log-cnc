import { WorkLog } from './work-log';

export interface LogCardDraft {
  technicianName: string;
  duration: string;
  note: string;
  imageFile: File | null;
  imagePreview: string | null;
}

export interface CompleteLogPayload extends LogCardDraft {
  log: WorkLog;
}

export interface CompletedJob {
  id: string | number;
  title: string;
  technician_name: string;
  duration: string;
  created_at?: string;
  is_paid?: boolean;
  paid_at?: string | null;

  engineer_image_url?: string | null;
  technician_image_url?: string | null;
  technician_note?: string | null;

  engineer_images?: string[];
  technician_images?: string[];
}

export interface PreviewImage {
  url: string;
  label: string;
}

export function toCompletedJob(
  payload: CompleteLogPayload,
  uploadedTechnicianImageUrl?: string | null
): CompletedJob {
  const { log, technicianName, duration, note, imagePreview } = payload;

  return {
    id: log.id ?? crypto.randomUUID(),
    title: log.title,
    technician_name: technicianName,
    duration,
    created_at: new Date().toISOString(),
    is_paid: false,
    paid_at: null,
    engineer_image_url: log.engineer_image_url ?? log.image_url ?? null,
    technician_image_url: uploadedTechnicianImageUrl ?? imagePreview ?? null,
    technician_note: note || null,
  };
}