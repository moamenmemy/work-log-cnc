import { ChangeDetectorRef, Component, Input, inject, signal } from '@angular/core';
import { WorkLog } from '../../../../core/interface/work-log';
import { SupabaseService } from '../../../../core/services/supbase';
import { LogCardDraft } from '../../../../core/interface/log-timeline';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

interface WorkLogWithExtras extends WorkLog {
  file_url?: string;
  engineer_image_url?: string | null;
  technician_image_url?: string | null;
  technician_note?: string | null;
  is_paid?: boolean;
  paid_at?: string | null;
}

@Component({
  selector: 'app-log-timeline',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './log-timeline.html',
  styleUrl: './log-timeline.scss',
})
export class LogTimeline {
  @Input({ required: true }) logs: WorkLog[] = [];
  private supabaseService = inject(SupabaseService);
  private cdr = inject(ChangeDetectorRef);

  completedByInput: { [key: string]: boolean } = {};
  completionDrafts: { [key: string]: LogCardDraft } = {};
  isSubmittingCompletion: { [key: string]: boolean } = {};

  // تكبير الصورة عند الضغط عليها
  zoomedImageUrl = signal<string | null>(null);
  zoomedImageLabel = signal<string>('معاينة الصورة');

  private getLogKey(log: WorkLog): string {
    return String(log.id ?? log.title);
  }

  getDraft(log: WorkLog): LogCardDraft {
    const key = this.getLogKey(log);
    if (!this.completionDrafts[key]) {
      this.completionDrafts[key] = {
        technicianName: log.engineer_name ?? '',
        duration: '',
        note: '',
        imageFile: null,
        imagePreview: null,
      };
    }
    return this.completionDrafts[key];
  }

  openImageZoom(url?: string | null, label = 'معاينة الصورة'): void {
    if (!url) return;
    this.zoomedImageLabel.set(label);
    this.zoomedImageUrl.set(url);
  }

  closeImageZoom(): void {
    this.zoomedImageUrl.set(null);
  }

  // استخراج رابط الملف المرفق إن وُجد
  getFileUrl(log: WorkLog): string | null {
    const extraLog = log as WorkLogWithExtras;
    if (extraLog.file_url) return extraLog.file_url;

    if (log.notes) {
      const match = log.notes.match(/https?:\/\/\S+/);
      if (match) return match[0];
    }
    return null;
  }

  // إزالة سطر الرابط الخام من نص الملاحظات عشان يظهر كرابط تحميل مستقل
  getCleanNotes(log: WorkLog): string {
    if (!log.notes) return '';
    return log.notes
      .replace(/(\||•)?\s*رابط الملف:\s*https?:\/\/\S+/g, '')
      .trim();
  }

  openCompleteInput(log: WorkLog): void {
    const key = this.getLogKey(log);
    this.getDraft(log);
    this.completedByInput[key] = true;
    this.cdr.markForCheck();
  }

  onImageFileChange(log: WorkLog, event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (!file) return;

    this.applyImageFile(log, file);
    inputEl.value = '';
  }

  onPasteCompletionImage(log: WorkLog, event: ClipboardEvent): void {
    const items = event.clipboardData?.items;
    if (!items) return;

    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          this.applyImageFile(log, file);
          break;
        }
      }
    }
  }

  private applyImageFile(log: WorkLog, file: File): void {
    const draft = this.getDraft(log);
    draft.imageFile = file;

    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      draft.imagePreview = URL.createObjectURL(file);
    }
    this.cdr.markForCheck();

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        draft.imagePreview = reader.result;
        this.cdr.markForCheck();
      }
    };
    reader.readAsDataURL(file);
  }

  clearCompletionImage(log: WorkLog): void {
    const draft = this.getDraft(log);
    draft.imageFile = null;
    draft.imagePreview = null;
    this.cdr.markForCheck();
  }

  private async dataUrlToFile(dataUrl: string, fileName: string): Promise<File> {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    return new File([blob], fileName, { type: blob.type || 'image/png' });
  }

  async confirmCompletion(log: WorkLog): Promise<void> {
    const key = this.getLogKey(log);
    if (this.isSubmittingCompletion[key]) return;

    const draft = this.getDraft(log);
    const techName = draft.technicianName.trim();
    const duration = draft.duration.trim();
    const note = draft.note.trim();
    const hasImage = Boolean(draft.imagePreview || draft.imageFile);

    if (!techName) {
      alert('من فضلك اكتب اسم الفني المسؤول عن إتمام الشغل!');
      return;
    }

    if (!duration) {
      alert('من فضلك اكتب وقت التشغيل!');
      return;
    }

    if (!hasImage) {
      alert('من فضلك ارفع أو الصق صورة قبل التأكيد!');
      return;
    }

    if (!log.id) return;

    this.isSubmittingCompletion[key] = true;
    this.cdr.markForCheck();

    try {
      const extraLog = log as WorkLogWithExtras;
      const engineerImageUrl = extraLog.engineer_image_url ?? log.image_url ?? null;

      let technicianImageUrl: string | null = null;
      if (draft.imageFile) {
        technicianImageUrl = await this.supabaseService.uploadImage(draft.imageFile);
      } else if (draft.imagePreview && draft.imagePreview.startsWith('data:image/')) {
        const file = await this.dataUrlToFile(
          draft.imagePreview,
          `tech_${Date.now()}.png`
        );
        technicianImageUrl = await this.supabaseService.uploadImage(file);
      } else if (draft.imagePreview && !draft.imagePreview.startsWith('blob:')) {
        technicianImageUrl = draft.imagePreview;
      }

      const extraParts = [
        `مدة التشغيل: ${duration}`,
        note ? `ملاحظة: ${note}` : '',
      ].filter(Boolean);

      const updatedNotes = [log.notes ?? '', ...extraParts]
        .filter(Boolean)
        .join(' • ')
        .trim();

      const updatedData: Record<string, unknown> = {
        status: 'Completed',
        progress: 100,
        engineer_name: techName,
        duration,
        notes: updatedNotes,
        image_url: engineerImageUrl,
        engineer_image_url: engineerImageUrl,
        technician_image_url: technicianImageUrl,
        technician_note: note || null,
        is_paid: false,
        paid_at: null,
      };

      await this.supabaseService.updateWorkLogStatus(
        log.id,
        updatedData as { status: string; progress: number; engineer_name?: string }
      );

      log.status = 'Completed';
      log.progress = 100;
      log.engineer_name = techName;
      log.duration = duration;
      log.notes = updatedNotes;
      if (engineerImageUrl) {
        log.image_url = engineerImageUrl;
      }
      extraLog.engineer_image_url = engineerImageUrl;
      extraLog.technician_image_url = technicianImageUrl;
      extraLog.technician_note = note || null;
      extraLog.is_paid = false;
      extraLog.paid_at = null;

      delete this.completionDrafts[key];
      this.completedByInput[key] = false;
    } catch (error) {
      console.error('Error confirming completion:', error);
      alert('تعذر حفظ إتمام التشغيلة. تأكد من الاتصال وحجم/نوع الصورة.');
    } finally {
      this.isSubmittingCompletion[key] = false;
      this.cdr.markForCheck();
    }
  }

  async markAsCompleted(log: WorkLog): Promise<void> {
    if (log.id) {
      const updatedData = {
        status: 'Completed' as const,
        progress: 100,
      };

      await this.supabaseService.updateWorkLogStatus(log.id, updatedData);

      log.status = 'Completed';
      log.progress = 100;
      this.cdr.markForCheck();
    }
  }

  async markAsPaid(log: WorkLog): Promise<void> {
    const extraLog = log as WorkLogWithExtras;
    if (!log.id || extraLog.is_paid) return;

    const { error } = await this.supabaseService.markJobAsPaid(log.id);
    if (!error) {
      extraLog.is_paid = true;
      extraLog.paid_at = new Date().toISOString();
      this.cdr.markForCheck();
    }
  }
}