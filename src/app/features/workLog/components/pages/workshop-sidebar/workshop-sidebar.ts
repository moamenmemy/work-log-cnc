import { Component, input, output } from '@angular/core';


export type WorkshopSection = 'running' | 'history' | 'paid';
@Component({
  selector: 'app-workshop-sidebar',
  imports: [],
  templateUrl: './workshop-sidebar.html',
  styleUrl: './workshop-sidebar.scss',
})
export class WorkshopSidebar {
activeSection = input<WorkshopSection>('running');
  inProgressCount = input<number>(0);
  completedCount = input<number>(0);
  paidCount = input<number>(0);

  sectionChange = output<WorkshopSection>();

  selectSection(section: WorkshopSection): void {
    this.sectionChange.emit(section);
  }
}
