import { Injectable, signal } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { WorkLog } from '../interface/work-log';
import { CompleteLogPayload } from '../interface/completed-job.model';

@Injectable({
  providedIn: 'root',
})
export class SupabaseService {
  private supabase: SupabaseClient;

  public logs = signal<WorkLog[]>([]);

  private supabaseUrl = 'https://zypdipdoeiuxnnnalppe.supabase.co';
  private supabaseKey = 'sb_publishable_w5r1L3UZ8rnsoZiU9krUWg_bCcAlnqh';

  constructor() {
    this.supabase = createClient(this.supabaseUrl, this.supabaseKey);
    this.listenToChanges();
    this.fetchLogs();
  }

  async fetchLogs() {
    const { data, error } = await this.supabase
      .from('work_logs')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data) {
      this.logs.set(data as WorkLog[]);
    }
  }

  private listenToChanges() {
    this.supabase
      .channel('public:work_logs')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'work_logs' },
        () => {
          this.fetchLogs();
        }
      )
      .subscribe();
  }

  // تحويل DataURL (مثل لقطة Ctrl+V) إلى File لرفعها على Storage
  private async dataUrlToFile(dataUrl: string, fileName = 'snapshot.png'): Promise<File> {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    return new File([blob], fileName, { type: blob.type || 'image/png' });
  }

  async addLog(log: WorkLog) {
    let finalImageUrl = log.image_url;

    // لو الصورة Base64، ارفعها على bucket: work-images واحفظ الرابط العام
    if (finalImageUrl && finalImageUrl.startsWith('data:image/')) {
      try {
        const file = await this.dataUrlToFile(
          finalImageUrl,
          log.dxfFileName ? `${log.dxfFileName}.png` : `paste_${Date.now()}.png`
        );
        finalImageUrl = await this.uploadImage(file);
      } catch (err) {
        console.error('Error uploading pasted image, fallback to null:', err);
        finalImageUrl = undefined;
      }
    }

    // رفع الملف المرفق (DXF / NC / أي ملف) إن وُجد
    let attachedFileUrl: string | undefined;
    if (log.file) {
      try {
        attachedFileUrl = await this.uploadAttachment(log.file);
      } catch (err) {
        console.error('Error uploading attached file:', err);
      }
    }

    // تجميع التفاصيل الإضافية في notes لو الأعمدة غير موجودة في الجدول
    const extraDetails: string[] = [];
    if (log.assistGas) {
      extraDetails.push(
        `الغاز: ${log.assistGas}${log.gasPressure ? ` (${log.gasPressure})` : ''}`
      );
    }
    if (log.operationType) {
      extraDetails.push(
        `النوع: ${log.operationType === 'rotary' ? 'مواسير/روتري' : 'لوح مسطح'}`
      );
    }
    if (log.dxfFileName) {
      extraDetails.push(`ملف: ${log.dxfFileName}`);
    }
    if (attachedFileUrl) {
      extraDetails.push(`رابط الملف: ${attachedFileUrl}`);
    }

    const combinedNotes = [log.notes?.trim(), ...extraDetails]
      .filter(Boolean)
      .join(' • ');

    // إرسال الأعمدة الأساسية فقط لتجنب خطأ PGRST204
    const payload: Record<string, unknown> = {
      title: log.title,
      engineer_name: log.engineer_name,
      material_type: log.material ?? log.material_type,
      thickness_mm: log.thicknessMm ?? log.thickness_mm,
      sheet_size: log.dimensions ?? log.sheet_size,
      notes: combinedNotes || null,
      status: log.status,
      progress: log.progress,
      image_url: finalImageUrl ?? null,
      created_at: log.created_at ?? new Date().toISOString(),
    };

    Object.keys(payload).forEach((key) => {
      if (payload[key] === undefined) {
        delete payload[key];
      }
    });

    const { data, error } = await this.supabase
      .from('work_logs')
      .insert([payload])
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as WorkLog;
  }

  async completeWorkLog(payload: CompleteLogPayload): Promise<WorkLog> {
    const { log, technicianName, duration, note, imageFile, imagePreview } = payload;

    if (log.id === undefined || log.id === null) {
      throw new Error('Cannot complete a work log without an id.');
    }

    let technicianImageUrl: string | null = null;

    if (imageFile) {
      technicianImageUrl = await this.uploadImage(imageFile);
    } else if (imagePreview && imagePreview.startsWith('data:image/')) {
      const file = await this.dataUrlToFile(imagePreview, `tech_${Date.now()}.png`);
      technicianImageUrl = await this.uploadImage(file);
    } else if (imagePreview) {
      technicianImageUrl = imagePreview;
    }

    const updatePayload: Record<string, unknown> = {
      status: 'Completed',
      progress: 100,
      engineer_name: technicianName || log.engineer_name || null,
      duration: duration || log.duration || null,
      technician_image_url: technicianImageUrl,
      technician_note: note || null,
      is_paid: false,
      paid_at: null,
    };

    const { data, error } = await this.supabase
      .from('work_logs')
      .update(updatePayload)
      .eq('id', log.id)
      .select()
      .single();

    if (error) {
      console.error('Error completing work log:', error);
      throw error;
    }

    await this.fetchLogs();
    return data as WorkLog;
  }

  async markJobAsPaid(jobId: string | number): Promise<{ error: Error | null }> {
    const paidAt = new Date().toISOString();

    const { error } = await this.supabase
      .from('work_logs')
      .update({
        is_paid: true,
        paid_at: paidAt,
      })
      .eq('id', jobId);

    if (!error) {
      this.logs.update((items) =>
        items.map((item) =>
          item.id === jobId ? { ...item, is_paid: true, paid_at: paidAt } : item
        )
      );
    }

    return { error };
  }

  async updateWorkLogStatus(
    id: string | number,
    updatedData: { status: string; progress: number; engineer_name?: string }
  ) {
    const { data, error } = await this.supabase
      .from('work_logs')
      .update(updatedData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating work log status:', error);
      throw error;
    }
    return data;
  }

  async uploadImage(file: File): Promise<string> {
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
    const filePath = `${Date.now()}_${cleanFileName}`;

    const { error } = await this.supabase.storage
      .from('work-images')
      .upload(filePath, file);

    if (error) {
      console.error('Error uploading image:', error);
      throw error;
    }

    const { data: publicUrlData } = this.supabase.storage
      .from('work-images')
      .getPublicUrl(filePath);

    return publicUrlData.publicUrl;
  }

  async uploadAttachment(file: File): Promise<string> {
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
    const filePath = `files/${Date.now()}_${cleanFileName}`;

    const { error } = await this.supabase.storage
      .from('work-images')
      .upload(filePath, file);

    if (error) {
      console.error('Error uploading attachment:', error);
      throw error;
    }

    const { data: publicUrlData } = this.supabase.storage
      .from('work-images')
      .getPublicUrl(filePath);

    return publicUrlData.publicUrl;
  }

  async getLogs() {
    const { data, error } = await this.supabase
      .from('work_logs')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching logs:', error);
      return [];
    }
    return data;
  }
}