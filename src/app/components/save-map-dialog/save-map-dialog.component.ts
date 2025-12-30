import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

export interface SaveMapDialogData {
  defaultName?: string;
  isEditMode?: boolean;
  mapId?: string | null;
}

@Component({
  selector: 'app-save-map-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule
  ],
  templateUrl: './save-map-dialog.component.html',
  styleUrl: './save-map-dialog.component.css'
})
export class SaveMapDialogComponent {
  mapForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    public dialogRef: MatDialogRef<SaveMapDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: SaveMapDialogData
  ) {
    // Pre-fill with default name if provided (for edit mode)
    const initialName = data?.defaultName || '';
    
    this.mapForm = this.fb.group({
      name: [initialName, [
        Validators.required,
        Validators.minLength(3),
        Validators.maxLength(100),
        Validators.pattern(/^[a-zA-Z0-9\s\-_]+$/)
      ]]
    });
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onSave(): void {
    if (this.mapForm.valid) {
      this.dialogRef.close(this.mapForm.value.name);
    }
  }

  getErrorMessage(): string {
    const nameControl = this.mapForm.get('name');
    if (nameControl?.hasError('required')) {
      return 'Polygon name is required';
    }
    if (nameControl?.hasError('minlength')) {
      return 'Polygon name must be at least 3 characters';
    }
    if (nameControl?.hasError('maxlength')) {
      return 'Polygon name must not exceed 100 characters';
    }
    if (nameControl?.hasError('pattern')) {
      return 'Polygon name can only contain letters, numbers, spaces, hyphens, and underscores';
    }
    return '';
  }
}

