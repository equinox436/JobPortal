/**
 * Phase 5 — resumes module tests (upload, list, download, delete, limits).
 */

import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { Resume, Skill } from '../src/database/models';
import { UPLOAD_DIR } from '../src/modules/resumes/service';
import { makeUser, type TestUser } from './helpers/fixtures';
import { resetDatabase, setupTestDatabase, teardownTestDatabase } from './helpers/test-db';

const app = createApp();

let jobseeker: TestUser;
let otherSeeker: TestUser;
let employer: TestUser;

const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');

beforeAll(async () => {
  await setupTestDatabase();
  await Skill.destroy({ where: {}, force: true });
  // Tests and the dev server share UPLOAD_DIR on disk — start from a clean
  // slate so leftovers from live smoke runs can't break file-count asserts.
  for (const file of fs.readdirSync(UPLOAD_DIR)) {
    fs.unlinkSync(path.join(UPLOAD_DIR, file));
  }
});

afterAll(async () => {
  await teardownTestDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  jobseeker = await makeUser({ role: 'jobseeker', name: 'Uploader' });
  otherSeeker = await makeUser({ role: 'jobseeker', name: 'Stranger' });
  employer = await makeUser({ role: 'employer', name: 'Employer' });
});

afterEach(() => {
  // Uploaded files are disposable test artifacts.
  for (const file of fs.readdirSync(UPLOAD_DIR)) {
    fs.unlinkSync(path.join(UPLOAD_DIR, file));
  }
});

function upload(cookie: string, overrides: { filename?: string; contentType?: string; content?: Buffer } = {}) {
  return request(app)
    .post('/api/v1/resumes')
    .set('Cookie', cookie)
    .attach('file', overrides.content ?? PDF_BYTES, {
      filename: overrides.filename ?? 'candidate-cv.pdf',
      contentType: overrides.contentType ?? 'application/pdf',
    });
}

describe('POST /api/v1/resumes', () => {
  it('stores a PDF and returns its metadata', async () => {
    const res = await upload(jobseeker.cookie);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      originalName: 'candidate-cv.pdf',
      mimeType: 'application/pdf',
      size: PDF_BYTES.length,
    });
    expect(res.body.data.downloadUrl).toContain('/api/v1/resumes/');
    expect(fs.readdirSync(UPLOAD_DIR)).toHaveLength(1);
  });

  it('rejects unsupported file types', async () => {
    const res = await upload(jobseeker.cookie, {
      filename: 'photo.png',
      contentType: 'image/png',
      content: Buffer.from('not-a-resume'),
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('PDF');
  });

  it('rejects a file whose bytes do not match the declared type', async () => {
    // Same trick an attacker would use: a real PDF MIME type, real .pdf
    // filename — but executable content on disk.
    const res = await upload(jobseeker.cookie, {
      filename: 'resume.pdf',
      contentType: 'application/pdf',
      content: Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00this-is-not-a-pdf'),
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('does not match');
    // The spoofed file must not linger on disk.
    expect(fs.readdirSync(UPLOAD_DIR)).toHaveLength(0);
    expect(await Resume.count()).toBe(0);
  });

  it('rejects an empty upload and removes the file', async () => {
    const res = await upload(jobseeker.cookie, { content: Buffer.alloc(0) });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('empty');
    expect(fs.readdirSync(UPLOAD_DIR)).toHaveLength(0);
  });

  it('rejects files over 5 MB', async () => {
    const res = await upload(jobseeker.cookie, { content: Buffer.alloc(6 * 1024 * 1024, 0x41) });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('5 MB');
  });

  it('rejects employers and anonymous callers', async () => {
    const byEmployer = await upload(employer.cookie);
    expect(byEmployer.status).toBe(403);

    const anonymous = await request(app)
      .post('/api/v1/resumes')
      .attach('file', PDF_BYTES, { filename: 'cv.pdf', contentType: 'application/pdf' });
    expect(anonymous.status).toBe(401);
  });
});

describe('GET /api/v1/resumes', () => {
  it('lists only the caller own resumes, newest first', async () => {
    await upload(jobseeker.cookie, { filename: 'first.pdf' });
    await upload(jobseeker.cookie, { filename: 'second.pdf' });
    await upload(otherSeeker.cookie, { filename: 'stranger.pdf' });

    const res = await request(app).get('/api/v1/resumes').set('Cookie', jobseeker.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].originalName).toBe('second.pdf');
  });
});

describe('GET /api/v1/resumes/:id/download', () => {
  it('serves the file to its owner with the original name', async () => {
    const uploaded = await upload(jobseeker.cookie, { filename: 'My CV (final).pdf' });

    const res = await request(app)
      .get(`/api/v1/resumes/${uploaded.body.data.id}/download`)
      .set('Cookie', jobseeker.cookie);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.headers['content-disposition']).toContain('My CV (final).pdf');
    expect(res.headers['content-length']).toBe(String(PDF_BYTES.length));
  });

  it('blocks other candidates but allows admins', async () => {
    const uploaded = await upload(jobseeker.cookie);

    const stranger = await request(app)
      .get(`/api/v1/resumes/${uploaded.body.data.id}/download`)
      .set('Cookie', otherSeeker.cookie);
    expect(stranger.status).toBe(403);

    const admin = await makeUser({ role: 'admin', name: 'Admin' });
    const asAdmin = await request(app)
      .get(`/api/v1/resumes/${uploaded.body.data.id}/download`)
      .set('Cookie', admin.cookie);
    expect(asAdmin.status).toBe(200);
  });
});

describe('DELETE /api/v1/resumes/:id', () => {
  it('removes the row and the file from disk', async () => {
    const uploaded = await upload(jobseeker.cookie);
    const row = await Resume.findByPk(uploaded.body.data.id);
    const filePath = path.join(UPLOAD_DIR, row!.fileName);
    expect(fs.existsSync(filePath)).toBe(true);

    const res = await request(app)
      .delete(`/api/v1/resumes/${uploaded.body.data.id}`)
      .set('Cookie', jobseeker.cookie);
    expect(res.status).toBe(200);

    expect(await Resume.findByPk(uploaded.body.data.id)).toBeNull();
    expect(fs.existsSync(filePath)).toBe(false);
  });

  it('blocks deletes by other candidates', async () => {
    const uploaded = await upload(jobseeker.cookie);

    const res = await request(app)
      .delete(`/api/v1/resumes/${uploaded.body.data.id}`)
      .set('Cookie', otherSeeker.cookie);
    expect(res.status).toBe(403);
  });
});
