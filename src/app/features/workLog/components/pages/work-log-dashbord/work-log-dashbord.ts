import { Component, OnInit, inject } from '@angular/core';
import { WorkLog } from '../../../../../core/interface/work-log';
import { SupabaseService } from '../../../../../core/services/supbase';
import { LogTimeline } from '../../log-timeline/log-timeline';
import { LogForm } from '../../log-form/log-form';
import { LogHistory } from '../log-history/log-history';
import { NavBar } from '../nav-bar/nav-bar';
import { WorkshopSidebar, WorkshopSection } from '../workshop-sidebar/workshop-sidebar';

interface WorkLogWithPayment extends WorkLog {
  is_paid?: boolean;
  paid_at?: string | null;
}

@Component({
  selector: 'app-work-work-log-dashbord',
  standalone: true,
  imports: [LogTimeline, LogForm, LogHistory, NavBar, WorkshopSidebar],
  templateUrl: './work-log-dashbord.html',
  styleUrl: './work-log-dashbord.scss',
})
export class WorkLogDashbord implements OnInit {
  public supabaseService = inject(SupabaseService);
  logs: WorkLog[] = [];
  activeSection: WorkshopSection = 'running';

  async ngOnInit() {
    await this.loadLogs();
  }

  async loadLogs() {
    try {
      const data = await this.supabaseService.getLogs();
      if (data) {
        this.logs = data;
      }
    } catch (err) {
      console.error('Error loading logs:', err);
    }
  }

  private isPaidLog(log: WorkLog): boolean {
    const item = log as WorkLogWithPayment;
    return log.status === 'Paid' || Boolean(item.is_paid);
  }

  get inProgressLogs(): WorkLog[] {
    return this.logs.filter(
      (log: WorkLog) => log.status !== 'Completed' && !this.isPaidLog(log)
    );
  }

  get completedLogs(): WorkLog[] {
    return this.logs.filter(
      (log: WorkLog) => log.status === 'Completed' && !this.isPaidLog(log)
    );
  }

  get paidLogs(): WorkLog[] {
    return this.logs.filter((log: WorkLog) => this.isPaidLog(log));
  }

  async onSaveLog(newLog: WorkLog) {
    try {
      const savedLog = await this.supabaseService.addLog(newLog);
      if (savedLog) {
        this.logs = [savedLog, ...this.logs];
      } else {
        await this.loadLogs();
      }
    } catch (err) {
      console.error('Error saving log:', err);
    }
  }

  async onJobPaid(paidLog: WorkLog) {
    const nowIso = new Date().toISOString();
    this.logs = this.logs.map((item) =>
      item.id === paidLog.id
        ? ({
            ...item,
            status: 'Paid',
            is_paid: true,
            paid_at: nowIso,
          } as WorkLogWithPayment)
        : item
    );

    await this.loadLogs();
  }
}