
import { Component, Input } from '@angular/core';
@Component({
  selector: 'app-nav-bar',
  imports: [],
  templateUrl: './nav-bar.html',
  styleUrl: './nav-bar.scss',
})
export class NavBar {
@Input() inProgressCount = 0;
  @Input() completedCount = 0;
}
