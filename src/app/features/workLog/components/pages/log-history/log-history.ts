import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WorkLog } from '../../../../../core/interface/work-log';
import { SupabaseService } from '../../../../../core/services/supbase';

interface WorkLogWithExtras extends WorkLog {
  date?: string;
  engineer_image_url?: string | null;
  technician_image_url?: string | null;
  technician_note?: string | null;
  is_paid?: boolean;
  paid_at?: string | null;
}

@Component({
  selector: 'app-log-history',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './log-history.html',
  styleUrl: './log-history.scss',
})
export class LogHistory {
  @Input() logs: WorkLog[] = [];
  @Output() paid = new EventEmitter<WorkLog>();
  private supabaseService = inject(SupabaseService);

  zoomedImageUrl = signal<string | null>(null);
  zoomedImageLabel = signal<string>('معاينة الصورة');
  payingJobId = signal<string | number | null>(null);

  openImageZoom(url?: string | null, label = 'معاينة الصورة'): void {
    if (!url) return;
    this.zoomedImageLabel.set(label);
    this.zoomedImageUrl.set(url);
  }

  closeImageZoom(): void {
    this.zoomedImageUrl.set(null);
  }

  async markAsPaid(log: WorkLog): Promise<void> {
    const extraLog = log as WorkLogWithExtras;
    if (!log.id || extraLog.is_paid || this.payingJobId() === log.id) return;

    this.payingJobId.set(log.id);
    const { error } = await this.supabaseService.markJobAsPaid(log.id);
    this.payingJobId.set(null);

    if (!error) {
      extraLog.is_paid = true;
      extraLog.paid_at = new Date().toISOString();
      this.paid.emit(log);
    }
  }
}