export type MaintenancePhotoView = {
  id: string;
  originalName: string;
  sizeBytes: number;
  createdAt: string;
  signedUrl: string;
};

export type PreparedMaintenancePhoto = {
  id: string;
  file: File;
  originalSize: number;
  optimizedSize: number;
  previewUrl: string;
};
