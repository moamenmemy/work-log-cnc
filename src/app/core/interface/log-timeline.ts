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