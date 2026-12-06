'use client';

/**
 * Resume management — upload (PDF/DOC/DOCX ≤5 MB), list, download, delete.
 * Files live on the API; download links are authenticated (the access-token
 * cookie rides along on the top-level navigation).
 */

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { FileText, Trash2, Upload } from 'lucide-react';
import type { ResumeDTO } from '@recruit/shared-types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDateTime, formatFileSize } from '@/lib/format';
import { ApiError, apiUrl } from '@/services/api-client';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

const ACCEPT = '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export default function JobseekerResumePage() {
  const [resumes, setResumes] = useState<ResumeDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const result = await fetch(`${API_BASE}/resumes`, { credentials: 'include' })
        .then(async (res) => {
          const body = await res.json();
          if (!res.ok) throw new ApiError(body?.message ?? 'Failed to load resumes', res.status);
          return body.data as ResumeDTO[];
        });
      setResumes(result);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load resumes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function onUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // allow re-selecting the same file later
    if (!file) return;

    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      // FormData sets its own multipart boundary — do NOT set Content-Type.
      const res = await fetch(`${API_BASE}/resumes`, { method: 'POST', credentials: 'include', body: form });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new ApiError(body?.message ?? 'Upload failed', res.status);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function onDelete(resume: ResumeDTO) {
    if (!window.confirm(`Delete "${resume.originalName}"? Applications that already use it keep their history.`)) return;
    setBusyId(resume.id);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/resumes/${resume.id}`, { method: 'DELETE', credentials: 'include' });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new ApiError(body?.message ?? 'Delete failed', res.status);
      setResumes((current) => current.filter((item) => item.id !== resume.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Delete failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="container max-w-3xl py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Resume</h1>
          <p className="mt-1 text-muted-foreground">
            Keep your CV up to date — attach it when you apply to jobs. PDF, DOC, or DOCX up to 5 MB.
          </p>
        </div>
        <Button onClick={() => fileInputRef.current?.click()} disabled={uploading}>
          <Upload className="mr-1.5 h-4 w-4" aria-hidden />
          {uploading ? 'Uploading…' : 'Upload resume'}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => void onUpload(e)}
          aria-label="Resume file"
        />
      </div>

      {error && (
        <div className="mt-6 rounded-md bg-destructive/10 px-4 py-3 text-sm" role="alert">
          <p className="text-destructive">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="mt-6 space-y-3">
          {[0, 1].map((index) => (
            <div key={index} className="h-20 animate-pulse rounded-lg bg-muted" aria-hidden />
          ))}
        </div>
      ) : resumes.length === 0 ? (
        <Card className="mt-6">
          <CardContent className="py-10 text-center">
            <FileText className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
            <h2 className="mt-3 font-semibold">No resumes yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Upload your CV so you can attach it to applications in one click.
            </p>
            <Button className="mt-4" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
              <Upload className="mr-1.5 h-4 w-4" aria-hidden /> Upload your first resume
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="mt-6 space-y-3">
          {resumes.map((resume) => (
            <div
              key={resume.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <FileText className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0">
                  <p className="truncate font-medium">{resume.originalName}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatFileSize(resume.size)} · Uploaded {formatDateTime(resume.createdAt)}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button asChild variant="outline" size="sm">
                  <a href={apiUrl(resume.downloadUrl)}>Download</a>
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={busyId === resume.id}
                  onClick={() => void onDelete(resume)}
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden /> Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
