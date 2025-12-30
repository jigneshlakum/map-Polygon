import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { GeographyApiService } from '../../services/geography-api.service';
import { Subscription } from 'rxjs';

export interface GeographicListItem {
  geographicId: number;
  geographyCode: string;
  geographyName: string;
  createdOn: string;
  isActive: boolean;
}

@Component({
  selector: 'app-maps-list',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatToolbarModule,
    MatChipsModule,
    MatSnackBarModule
  ],
  templateUrl: './maps-list.component.html',
  styleUrl: './maps-list.component.css'
})
export class MapsListComponent implements OnInit, OnDestroy {
  displayedColumns: string[] = ['geographyCode', 'geographyName', 'createdOn', 'isActive', 'actions'];
  maps: GeographicListItem[] = [];
  isLoading = false;
  private mapsSubscription?: Subscription;

  constructor(
    private router: Router,
    private geographyApiService: GeographyApiService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.loadGeographicData();
  }

  ngOnDestroy(): void {
    if (this.mapsSubscription) {
      this.mapsSubscription.unsubscribe();
    }
  }

  /**
   * Load geographic data from API
   */
  loadGeographicData(): void {
    this.isLoading = true;
    
    this.geographyApiService.getAllGeographic().subscribe({
      next: (response) => {
        this.isLoading = false;
        console.log('=== Geographic Data Loaded ===');
        console.log(JSON.stringify(response, null, 2));
        
        if (response.status === true && response.data) {
          // Transform API data to list format
          this.maps = (response.data as any[]).map((item: any) => ({
            geographicId: item.geographicId,
            geographyCode: item.geographyCode || '',
            geographyName: item.geographyName || '',
            createdOn: item.createdOn || '',
            isActive: item.isActive !== undefined ? item.isActive : true
          }));
          
          console.log('Maps List:', this.maps);
        } else {
          this.snackBar.open(
            response.message || 'Failed to load geographic data',
            'Close',
            {
              duration: 3000,
              horizontalPosition: 'right',
              verticalPosition: 'top',
              panelClass: ['error-toast']
            }
          );
          this.maps = [];
        }
      },
      error: (error) => {
        this.isLoading = false;
        console.error('Error loading geographic data:', error);
        this.snackBar.open(
          error.message || 'Failed to connect to server. Please try again.',
          'Close',
          {
            duration: 4000,
            horizontalPosition: 'right',
            verticalPosition: 'top',
            panelClass: ['error-toast']
          }
        );
        this.maps = [];
      }
    });
  }

  /**
   * Format date for display
   */
  formatDate(dateString: string): string {
    if (!dateString) {
      return 'N/A';
    }
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (error) {
      return dateString;
    }
  }

  /**
   * Get status badge class
   */
  getStatusClass(isActive: boolean): string {
    return isActive ? 'chip-active' : 'chip-inactive';
  }

  /**
   * Get status text
   */
  getStatusText(isActive: boolean): string {
    return isActive ? 'Active' : 'Inactive';
  }

  onAddNewMap(): void {
    this.router.navigate(['/map-editor']);
  }

  onEditMap(id: number): void {
    this.router.navigate(['/map-editor', id.toString()]);
  }

  onDeleteMap(id: number): void {
    if (confirm('Are you sure you want to delete this geographic data?')) {
      this.isLoading = true;
      this.geographyApiService.deleteGeographic(id).subscribe({
        next: (response) => {
          this.isLoading = false;
          if (response.status === true) {
            this.snackBar.open(
              response.message || 'Geographic data deleted successfully',
              'Close',
              {
                duration: 3000,
                horizontalPosition: 'right',
                verticalPosition: 'top',
                panelClass: ['success-toast']
              }
            );
            // Reload data after deletion
            this.loadGeographicData();
          } else {
            this.snackBar.open(
              response.message || 'Failed to delete geographic data',
              'Close',
              {
                duration: 3000,
                horizontalPosition: 'right',
                verticalPosition: 'top',
                panelClass: ['error-toast']
              }
            );
          }
        },
        error: (error) => {
          this.isLoading = false;
          console.error('Error deleting geographic data:', error);
          this.snackBar.open(
            error.message || 'Failed to delete. Please try again.',
            'Close',
            {
              duration: 4000,
              horizontalPosition: 'right',
              verticalPosition: 'top',
              panelClass: ['error-toast']
            }
          );
        }
      });
    }
  }
}
