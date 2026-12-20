export type WorkLogStatus = 'Cutting' | 'Queued' | 'Rotary' | 'Completed' | string;
export type OperationMode = 'flat' | 'rotary';
export type AssistGas = 'O2' | 'Air';

export interface WorkLog {
  id?: string | number;
  title: string;
  jobCode?: string;
  file?: File;
  // الحقول الجديدة
  material?: string;
  thicknessMm?: number;
  operationType?: OperationMode;
  dimensions?: string;
  assistGas?: AssistGas;
  gasPressure?: string;
  dxfFileName?: string;
  dxfMeta?: string;
  remainingText?: string;
  cuttingSpeed?: string;
  batchQty?: string;

  // توافق مع الحقول القديمة لو مستخدمة في أي مكان
  category?: string;
  material_type?: string;
  thickness_mm?: number;
  sheet_size?: string;
  duration?: string;
  date?: string;
  image_url?: string;
  engineer_image_url?: string | null; // صورة القطعة/المخطط من المهندس

  notes?: string;
  engineer_notes?: string | null;
  engineer_name?: string;
  status: WorkLogStatus;
  progress: number;
  created_at?: string;
}