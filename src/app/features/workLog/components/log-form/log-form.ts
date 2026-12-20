import { Component, HostListener, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  AssistGas,
  OperationMode,
  WorkLog,
} from '../../../../core/interface/work-log';

@Component({
  selector: 'app-log-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './log-form.html',
  styleUrl: './log-form.scss',
})
export class LogForm {
  saveLog = output<WorkLog>();

  engineerName = signal<string>('');
  title = signal<string>('');
  selectedMaterial = signal<string>('ستانلس ستيل 304');
  thicknessMm = signal<number>(3.0);
  operationType = signal<OperationMode>('flat');
  selectedDimension = signal<string>('1500 × 3000 مم');
  customDimension = signal<string>('');
  assistGas = signal<AssistGas>('O2');
  gasPressure = signal<string>('18.5 بار');

  // الملف والصورة
  dxfFileName = signal<string>('gate_panel_cut_v2.dxf');
  dxfMeta = signal<string>('2.4 ميجابايت • 146 مسار قص مغلق • تم التحقق من التعشيق (Nesting 89%)');
  attachedFile = signal<File | null>(null);
  imageDataUrl = signal<string | null>(null);

  notes = signal<string>('');
  isSubmitting = signal<boolean>(false);
  submitError = signal<string | null>(null);

  readonly materials: string[] = [
    'ستانلس ستيل 304',
    'صاج أسود ST-52',
    'ألومنيوم 6061',
    'نحاس أصفر',
    'صاج مجلفن',
  ];

  readonly thicknesses: number[] = [0.5, 0.8, 1, 1.25, 1.5, 2, 3, 4, 5];

  private readonly allThicknesses: number[] = [
    0.5, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20,
  ];

  readonly flatDimensions: { label: string; sub: string }[] = [
    { label: '1250 × 2500 مم', sub: 'ستاندرد ورشة' },
    { label: '1500 × 3000 مم', sub: 'مقاس لوح كبير' },
  ];

  readonly rotaryDimensions: { label: string; sub: string }[] = [
    { label: 'ماسورة قطر 76 × 6000 مم', sub: 'روتري 3 بوصة' },
    { label: 'علبة مربعة 60 × 60 × 6000 مم', sub: 'روتري 4-Axis' },
  ];

  // لصق صورة مباشرة بالـ Ctrl+V
  @HostListener('paste', ['$event'])
  onPaste(event: ClipboardEvent): void {
    const items = event.clipboardData?.items;
    if (!items) return;

    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (!file) continue;

        this.submitError.set(null);
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            this.imageDataUrl.set(reader.result);
          }
        };
        reader.readAsDataURL(file);
        break;
      }
    }
  }

  stepThickness(delta: number): void {
    const current = this.thicknessMm();
    const list = this.allThicknesses;
    const exactIndex = list.findIndex((v) => Math.abs(v - current) < 0.001);

    if (delta > 0) {
      if (exactIndex !== -1) {
        const nextIndex = Math.min(list.length - 1, exactIndex + 1);
        this.thicknessMm.set(list[nextIndex]);
      } else {
        const nextGreater = list.find((v) => v > current);
        this.thicknessMm.set(nextGreater ?? list[list.length - 1]);
      }
    } else {
      if (exactIndex !== -1) {
        const prevIndex = Math.max(0, exactIndex - 1);
        this.thicknessMm.set(list[prevIndex]);
      } else {
        const prevSmaller = [...list].reverse().find((v) => v < current);
        this.thicknessMm.set(prevSmaller ?? list[0]);
      }
    }
  }

  selectThickness(val: number): void {
    const clamped = Math.min(20, Math.max(0.5, Number(val)));
    this.thicknessMm.set(clamped);
  }

  onThicknessInput(value: string | number): void {
    const parsed = Number(value);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.min(20, Math.max(0.5, Number(parsed.toFixed(2))));
    this.thicknessMm.set(clamped);
  }

  setOperationMode(mode: OperationMode): void {
    this.operationType.set(mode);
    if (mode === 'flat') {
      this.selectedDimension.set('1500 × 3000 مم');
      this.assistGas.set('O2');
      this.gasPressure.set('0.8 بار');
    } else {
      this.selectedDimension.set('ماسورة قطر 76 × 6000 مم');
      this.assistGas.set('Air');
      this.gasPressure.set('6.5 بار');
    }
  }

  selectGas(gas: AssistGas): void {
    this.assistGas.set(gas);
    if (gas === 'O2') {
      this.gasPressure.set('0.8 بار');
    } else {
      this.gasPressure.set('6.5 بار');
    }
  }

  // اختيار ملف (DXF / NC / PDF / أي ملف) وحفظ كائن File للرفع
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.attachedFile.set(file);
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    this.dxfFileName.set(file.name);
    this.dxfMeta.set(`${sizeMb} ميجابايت • جاهز للرفع والحفظ`);
    input.value = '';
  }

  // اختيار صورة من الجهاز
  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.submitError.set(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.imageDataUrl.set(reader.result);
      }
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  clearImage(): void {
    this.imageDataUrl.set(null);
  }

  submitForm(): void {
    if (this.isSubmitting()) return;

    const cleanTitle = this.title().trim();
    const cleanEngineer = this.engineerName().trim();
    if (!cleanTitle) {
      this.submitError.set('من فضلك اكتب اسم المشروع / كود أمر الشغل أولاً.');
      return;
    }

    this.submitError.set(null);
    this.isSubmitting.set(true);

    const finalDimensions =
      this.selectedDimension() === 'custom'
        ? this.customDimension().trim() || 'مقاس مخصص'
        : this.selectedDimension();

    const newLog: WorkLog = {
      title: cleanTitle,
      engineer_name: cleanEngineer || 'غير محدد',
      material: this.selectedMaterial(),
      material_type: this.selectedMaterial(),
      thicknessMm: this.thicknessMm(),
      thickness_mm: this.thicknessMm(),
      operationType: this.operationType(),
      dimensions: finalDimensions,
      sheet_size: finalDimensions,
      assistGas: this.assistGas(),
      gasPressure: this.gasPressure(),
      dxfFileName: this.dxfFileName(),
      dxfMeta: this.dxfMeta(),
      file: this.attachedFile() ?? undefined,
      image_url: this.imageDataUrl() ?? undefined,
      notes: this.notes().trim(),
      status: this.operationType() === 'rotary' ? 'Rotary' : 'Cutting',
      progress: 15,
      remainingText: 'جاري البدء الآن',
      cuttingSpeed: this.assistGas() === 'O2' ? '950 مم/د' : '1400 مم/د',
      created_at: new Date().toISOString(),
    };

    try {
      this.saveLog.emit(newLog);

      this.title.set('');
      this.customDimension.set('');
      this.notes.set('');
      this.attachedFile.set(null);
      this.imageDataUrl.set(null);
    } finally {
      this.isSubmitting.set(false);
    }
  }
}