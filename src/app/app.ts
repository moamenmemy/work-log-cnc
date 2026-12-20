import { Component, signal } from '@angular/core';
import { WorkLogDashbord } from './features/workLog/components/pages/work-log-dashbord/work-log-dashbord';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [WorkLogDashbord],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('work-log-app');
}
