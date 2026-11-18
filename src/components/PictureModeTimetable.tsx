import React, { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  UploadCloud,
  Camera,
  Image as ImageIcon,
  Trash2,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Info,
  Calendar,
  Clock,
  MapPin,
  User,
  BookOpen,
  X,
  FileCheck
} from 'lucide-react';
import { TimetableEntry, DayOfWeek, DAYS_OF_WEEK } from '../types/timetable';
import { saveAllTimetableEntries } from '../services/timetableService';

export interface PictureExtractedRow {
  id: string;
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  start: string;
  end: string;
  subject: string;
  room: string;
  teacher: string;
}

interface PictureModeTimetableProps {
  currentEntries: TimetableEntry[];
  onSaved: (message: string) => void;
  onSwitchToManual: () => void;
}

const GROQ_DAYS: Array<'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun'> = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun'
];

const GROQ_TO_APP_DAY: Record<'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun', DayOfWeek> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday'
};

const MAX_FILES = 3;
const MAX_RAW_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const PictureModeTimetable: React.FC<PictureModeTimetableProps> = ({
  currentEntries,
  onSaved,
  onSwitchToManual
}) => {
  const { user } = useAuth();

  // Uploaded files state
  const [selectedImages, setSelectedImages] = useState<
    { id: string; file: File; previewUrl: string; base64: string; sizeKb: number }[]
  >([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Review & Edit state
  const [extractedRows, setExtractedRows] = useState<PictureExtractedRow[] | null>(null);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  /**
   * Resizes & compresses an image in browser using an HTML Canvas.
   * Keeps maximum dimension <= 2048px, JPEG quality 0.82 to guarantee < 5 MB and fast vision OCR.
   */
  const compressImage = (file: File): Promise<{ base64: string; sizeKb: number }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 2048;
          let width = img.width;
          let height = img.height;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({
              base64: e.target?.result as string,
              sizeKb: Math.round(file.size / 1024)
            });
            return;
          }

          // Fill white background in case of transparent PNGs
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          const sizeKb = Math.round((compressedDataUrl.length * 3) / 4 / 1024);
          resolve({ base64: compressedDataUrl, sizeKb });
        };
        img.onerror = () => reject(new Error('Failed to load image for compression.'));
        img.src = e.target?.result as string;
      };
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(file);
    });
  };

  /**
   * Handles files added via input, drag-and-drop, or camera.
   */
  const handleFiles = async (files: FileList | File[]) => {
    setErrorMessage(null);
    const validFiles: File[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      // Check type
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setErrorMessage(
          `"${file.name}" is not a supported format. Please upload JPG, PNG, or WEBP images only.`
        );
        return;
      }
      // Check raw file size limit (5MB)
      if (file.size > MAX_RAW_FILE_SIZE_BYTES) {
        setErrorMessage(
          `"${file.name}" is ${(file.size / (1024 * 1024)).toFixed(1)} MB. File size must be under 5 MB.`
        );
        return;
      }
      validFiles.push(file);
    }

    if (selectedImages.length + validFiles.length > MAX_FILES) {
      setErrorMessage(`You can upload a maximum of ${MAX_FILES} timetable images at a time.`);
      return;
    }

    try {
      setProcessingStatus('Optimizing image quality...');
      const newImages = await Promise.all(
        validFiles.map(async (file) => {
          const { base64, sizeKb } = await compressImage(file);
          return {
            id: `img_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            file,
            previewUrl: URL.createObjectURL(file),
            base64,
            sizeKb
          };
        })
      );
      setSelectedImages((prev) => [...prev, ...newImages]);
      setProcessingStatus('');
    } catch (err: any) {
      setErrorMessage(err.message || 'Error preparing image preview.');
      setProcessingStatus('');
    }
  };

  const handleRemoveImage = (id: string) => {
    setSelectedImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((img) => img.id !== id);
    });
  };

  const handleClearAllImages = () => {
    selectedImages.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    setSelectedImages([]);
    setErrorMessage(null);
  };

  /**
   * Calls the server endpoint `/api/parse-timetable` with Firebase ID token.
   */
  const handleExtractTimetable = async () => {
    if (!user) {
      setErrorMessage('You must be logged in to analyze timetable pictures.');
      return;
    }

    if (selectedImages.length === 0) {
      setErrorMessage('Please select or take at least one timetable photo first.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    setProcessingStatus('Sending images to Groq Vision AI...');

    try {
      const idToken = await user.getIdToken();

      const response = await fetch('/api/parse-timetable', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({
          images: selectedImages.map((img) => img.base64)
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Server error (HTTP ${response.status})`);
      }

      if (!data.entries || data.entries.length === 0) {
        throw new Error(
          'NO_TIMETABLE_FOUND: No timetable classes or subjects were recognized in the picture. Try taking a photo closer to the text with good lighting.'
        );
      }

      // Convert response to editable rows
      const rows: PictureExtractedRow[] = data.entries.map((item: any, idx: number) => ({
        id: `extracted_${Date.now()}_${idx}`,
        day: item.day || 'Mon',
        start: item.start || '09:00',
        end: item.end || '09:50',
        subject: item.subject || 'Class',
        room: item.room || '',
        teacher: item.teacher || ''
      }));

      // Sort chronologically by day & start time
      const dayOrder: Record<string, number> = {
        Mon: 0,
        Tue: 1,
        Wed: 2,
        Thu: 3,
        Fri: 4,
        Sat: 5,
        Sun: 6
      };
      rows.sort((a, b) => {
        const dDiff = (dayOrder[a.day] ?? 0) - (dayOrder[b.day] ?? 0);
        if (dDiff !== 0) return dDiff;
        return a.start.localeCompare(b.start);
      });

      setExtractedRows(rows);
    } catch (err: any) {
      console.error('Extraction error:', err);
      let friendly = err.message || 'Failed to extract timetable.';
      if (friendly.includes('GROQ_RATE_LIMIT')) {
        friendly = 'Groq Vision AI rate limit reached. Please wait 1 minute before trying again.';
      } else if (friendly.includes('TIMETABLE_TIMEOUT')) {
        friendly = 'AI extraction timed out. Please try uploading a single, clear photo.';
      } else if (friendly.includes('INVALID_IMAGE')) {
        friendly = 'The uploaded image could not be processed. Please check image quality and format.';
      } else if (friendly.includes('NO_TIMETABLE_FOUND')) {
        friendly =
          'No timetable detected in the photo. Please ensure the schedule headers (Day, Time, Subject) are clearly visible.';
      }
      setErrorMessage(friendly);
    } finally {
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  // Row editor actions
  const handleUpdateRow = (id: string, field: keyof PictureExtractedRow, value: string) => {
    if (!extractedRows) return;
    setExtractedRows(
      extractedRows.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const handleDeleteRow = (id: string) => {
    if (!extractedRows) return;
    setExtractedRows(extractedRows.filter((r) => r.id !== id));
  };

  const handleAddRow = () => {
    const newRow: PictureExtractedRow = {
      id: `extracted_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      day: 'Mon',
      start: '09:00',
      end: '10:00',
      subject: '',
      room: '',
      teacher: ''
    };
    setExtractedRows((prev) => (prev ? [...prev, newRow] : [newRow]));
  };

  /**
   * Final Save to Firebase: supports both 'replace' and 'merge' modes.
   */
  const handleConfirmSave = async (mode: 'replace' | 'merge') => {
    if (!user || !extractedRows) return;

    // Filter out rows without subject
    const validRows = extractedRows.filter((r) => r.subject.trim().length > 0);
    if (validRows.length === 0) {
      setErrorMessage('Please provide a subject name for at least one timetable row.');
      setIsSaveModalOpen(false);
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      // Map rows to TimetableEntry format
      const formattedNewEntries: TimetableEntry[] = validRows.map((row) => {
        const dayOfWeek = GROQ_TO_APP_DAY[row.day] || 'Monday';
        const notesParts: string[] = [];
        if (row.room) notesParts.push(`Room: ${row.room}`);
        if (row.teacher) notesParts.push(`Teacher: ${row.teacher}`);

        return {
          id: `entry_pic_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          dayOfWeek,
          startTime: row.start,
          endTime: row.end,
          subject: row.subject.trim(),
          location: row.room.trim(),
          room: row.room.trim(),
          teacher: row.teacher.trim(),
          notes: notesParts.join(' • '),
          isRecurring: true, // weekly timetable
          completed: false,
          category: 'study'
        };
      });

      let finalEntries: TimetableEntry[] = [];

      if (mode === 'replace') {
        finalEntries = formattedNewEntries;
      } else {
        // Merge: keep current entries and append new non-duplicate entries
        const existingMap = new Set(
          currentEntries.map(
            (e) => `${e.dayOfWeek}_${e.startTime}_${e.endTime}_${e.subject.toLowerCase()}`
          )
        );
        const deduplicatedNew = formattedNewEntries.filter(
          (e) =>
            !existingMap.has(
              `${e.dayOfWeek}_${e.startTime}_${e.endTime}_${e.subject.toLowerCase()}`
            )
        );
        finalEntries = [...currentEntries, ...deduplicatedNew];
      }

      await saveAllTimetableEntries(user.uid, finalEntries);

      const msg =
        mode === 'replace'
          ? `Successfully replaced timetable with ${formattedNewEntries.length} classes from your photo.`
          : `Merged ${formattedNewEntries.length} classes into your existing timetable.`;

      onSaved(msg);
      // Clean up state
      setExtractedRows(null);
      handleClearAllImages();
      setIsSaveModalOpen(false);
      onSwitchToManual();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save timetable to Firebase.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Informational Guidance Banner */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 border border-emerald-200 dark:border-emerald-800/60 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-emerald-600 text-white shrink-0 mt-0.5">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <span>AI Picture Mode (Groq Vision OCR)</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-200 text-[10px] font-mono font-bold">
                Multi-Image Supported
              </span>
            </h3>
            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              Snap a picture or upload up to 3 screenshots of your school, college, or work schedule.
              The AI will read days, class times, subjects, classrooms, and teachers for you to review and confirm.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSwitchToManual}
          className="self-start sm:self-auto shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 transition"
        >
          <span>Back to Manual Mode</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Error notification alert */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/70 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-800 dark:text-red-200 flex items-start justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">Extraction Issue</p>
              <p className="font-normal opacity-90">{errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="p-1 hover:opacity-75 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* STEP 1: UPLOAD & PREVIEW SECTION (shown if not in review mode) */}
      {!extractedRows && (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <span>Upload Timetable Images</span>
                <span className="text-xs text-stone-400 font-mono">
                  ({selectedImages.length}/{MAX_FILES})
                </span>
              </h2>
              <p className="text-xs text-stone-500">
                Supports JPG, PNG, and WEBP. High-resolution timetable sheets or phone captures work best.
              </p>
            </div>

            {selectedImages.length > 0 && (
              <button
                type="button"
                onClick={handleClearAllImages}
                className="text-xs text-red-600 dark:text-red-400 hover:underline flex items-center gap-1 font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            )}
          </div>

          {/* Drag & Drop Upload Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files) {
                handleFiles(e.dataTransfer.files);
              }
            }}
            className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all flex flex-col items-center justify-center space-y-3 cursor-pointer ${
              isDragging
                ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 scale-[0.99]'
                : 'border-stone-300 dark:border-stone-700 hover:border-emerald-500/80 hover:bg-stone-50/60 dark:hover:bg-stone-850/40'
            }`}
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-xs">
              <UploadCloud className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Click to browse or drag and drop timetable images
              </p>
              <p className="text-xs text-stone-500">
                JPG, PNG, or WEBP up to 5 MB per image (Max {MAX_FILES} images)
              </p>
            </div>

            {/* Quick Actions */}
            <div
              className="flex flex-wrap items-center justify-center gap-2 pt-2"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Select Files</span>
              </button>

              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 text-xs font-semibold shadow-xs transition"
              >
                <Camera className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Take Photo</span>
              </button>
            </div>

            {/* Hidden native inputs */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>

          {/* Image Previews Grid */}
          {selectedImages.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-stone-500 uppercase tracking-wider px-1">
                Selected Images ({selectedImages.length})
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {selectedImages.map((img, index) => (
                  <div
                    key={img.id}
                    className="relative rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/50 p-2.5 shadow-xs flex flex-col space-y-2 group"
                  >
                    <div className="relative aspect-4/3 rounded-xl overflow-hidden bg-stone-200 dark:bg-stone-900">
                      <img
                        src={img.previewUrl}
                        alt={`Timetable preview ${index + 1}`}
                        className="w-full h-full object-contain"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-white text-[10px] font-mono font-bold">
                        Photo #{index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(img.id)}
                        className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white shadow-md transition"
                        title="Remove image"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-[11px] px-1 text-stone-500">
                      <span className="truncate max-w-[140px] font-medium text-stone-700 dark:text-stone-300">
                        {img.file.name}
                      </span>
                      <span className="font-mono text-[10px] bg-stone-200 dark:bg-stone-700 px-1.5 py-0.2 rounded">
                        {img.sizeKb} KB
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Extraction Trigger Button */}
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-stone-100 dark:border-stone-800">
                <div className="text-xs text-stone-500 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-emerald-600" />
                  <span>
                    The AI will extract structured classes. You will review and edit every row before anything is saved.
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleExtractTimetable}
                  disabled={isProcessing || selectedImages.length === 0}
                  className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{processingStatus || 'Analyzing with Groq Vision...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-emerald-200" />
                      <span>Extract Timetable ({selectedImages.length} {selectedImages.length === 1 ? 'image' : 'images'})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 2: REVIEW & EDIT EXTRACTED TIMETABLE SCREEN */}
      {extractedRows && (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800 gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Review & Fix Extracted Timetable
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 text-xs font-mono font-bold">
                  {extractedRows.length} {extractedRows.length === 1 ? 'class' : 'classes'} found
                </span>
              </div>
              <p className="text-xs text-stone-500">
                Verify each subject, day, and time slot. You can edit any field, add missing classes, or delete wrong rows before saving.
              </p>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Row</span>
              </button>

              <button
                type="button"
                onClick={() => setExtractedRows(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Upload Again</span>
              </button>
            </div>
          </div>

          {/* Interactive Editable Table */}
          <div className="overflow-x-auto border border-stone-200 dark:border-stone-800 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 dark:bg-stone-800/80 border-b border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-2.5 px-3 w-28">Day</th>
                  <th className="py-2.5 px-3 w-28">Start</th>
                  <th className="py-2.5 px-3 w-28">End</th>
                  <th className="py-2.5 px-3 min-w-[180px]">Subject / Course *</th>
                  <th className="py-2.5 px-3 w-32">Room</th>
                  <th className="py-2.5 px-3 w-36">Teacher</th>
                  <th className="py-2.5 px-3 w-16 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {extractedRows.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-stone-50/50 dark:hover:bg-stone-800/40 transition"
                  >
                    {/* Day selector */}
                    <td className="py-2 px-3">
                      <select
                        value={row.day}
                        onChange={(e) =>
                          handleUpdateRow(row.id, 'day', e.target.value as any)
                        }
                        className="w-full px-2 py-1 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 font-bold text-xs"
                      >
                        {GROQ_DAYS.map((d) => (
                          <option key={d} value={d}>
                            {d} ({GROQ_TO_APP_DAY[d].slice(0, 3)})
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Start time */}
                    <td className="py-2 px-3">
                      <input
                        type="time"
                        value={row.start}
                        onChange={(e) => handleUpdateRow(row.id, 'start', e.target.value)}
                        className="w-full px-2 py-1 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 font-mono text-xs"
                      />
                    </td>

                    {/* End time */}
                    <td className="py-2 px-3">
                      <input
                        type="time"
                        value={row.end}
                        onChange={(e) => handleUpdateRow(row.id, 'end', e.target.value)}
                        className="w-full px-2 py-1 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 font-mono text-xs"
                      />
                    </td>

                    {/* Subject name */}
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        placeholder="Subject name"
                        value={row.subject}
                        onChange={(e) => handleUpdateRow(row.id, 'subject', e.target.value)}
                        className={`w-full px-2.5 py-1 rounded-lg bg-white dark:bg-stone-900 border text-xs font-semibold ${
                          !row.subject.trim()
                            ? 'border-red-400 focus:ring-red-500'
                            : 'border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:ring-emerald-500'
                        }`}
                      />
                    </td>

                    {/* Room */}
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        placeholder="Room (opt)"
                        value={row.room}
                        onChange={(e) => handleUpdateRow(row.id, 'room', e.target.value)}
                        className="w-full px-2 py-1 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs"
                      />
                    </td>

                    {/* Teacher */}
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        placeholder="Teacher (opt)"
                        value={row.teacher}
                        onChange={(e) => handleUpdateRow(row.id, 'teacher', e.target.value)}
                        className="w-full px-2 py-1 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs"
                      />
                    </td>

                    {/* Actions */}
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteRow(row.id)}
                        className="p-1 rounded-lg text-stone-400 hover:text-red-600 transition"
                        title="Delete row"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Bottom Confirmation Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-stone-100 dark:border-stone-800">
            <div className="text-xs text-stone-500">
              <span>Current timetable has {currentEntries.length} classes. When saving, you can choose to replace or merge.</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setExtractedRows(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
              >
                Discard
              </button>

              <button
                type="button"
                onClick={() => setIsSaveModalOpen(true)}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirm &amp; Save to Timetable</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION MODAL: REPLACE VS MERGE CHOICE */}
      {isSaveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                <FileCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Save Extracted Timetable
                </h3>
                <p className="text-xs text-stone-500">Choose how to update your schedule</p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
              You are about to save <strong className="text-stone-900 dark:text-stone-100">{extractedRows?.length || 0} classes</strong> to your weekly timetable. How would you like to apply these changes?
            </p>

            <div className="space-y-2.5 pt-1">
              {/* Option A: Replace */}
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleConfirmSave('replace')}
                className="w-full text-left p-3.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 transition group"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                    Replace Entire Weekly Timetable
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 font-semibold">
                    Clears {currentEntries.length} existing
                  </span>
                </div>
                <p className="text-xs text-stone-500 mt-1">
                  Overwrites your existing timetable entries with the freshly extracted picture schedule.
                </p>
              </button>

              {/* Option B: Merge */}
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleConfirmSave('merge')}
                className="w-full text-left p-3.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 transition group"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                    Merge with Existing Timetable
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold">
                    Keeps {currentEntries.length} existing
                  </span>
                </div>
                <p className="text-xs text-stone-500 mt-1">
                  Adds the extracted classes alongside your existing schedule without overwriting prior tasks.
                </p>
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsSaveModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
