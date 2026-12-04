# Final implementation and verification report

## Implemented

- Added local OCR endpoints for CCCD front/back and BHYT, with JPEG/PNG/WebP validation, size limits, Vietnamese/English Tesseract recognition, QR decoding, field extraction, confidence warnings, card-type checks, and cross-document name/date-of-birth comparison.
- Added intake UI to select document images, run OCR, review/edit mapped fields, and check duplicate CCCD/BHYT identifiers before creating a patient. Uploaded images are not saved and raw OCR text is not returned.
- Added AES-GCM encryption for identity fields and keyed HMAC indexes for duplicate checks; document reads require a dedicated permission and are audit logged. OCR requests are rate-limited per user.
- Added Alembic revision `011_patient_identity_ocr`; the local database is at this revision.
- Added OCR runtime dependencies and Docker packages for Tesseract with Vietnamese and English trained data.
- Added `PII_ENCRYPTION_KEY` to environment templates and the ignored local `.env`; production settings require a separate key.
- Updated Next.js and its ESLint config to 16.4.6, moved the `shadcn` CLI to development dependencies, and updated a schema for Zod 4.
- Existing Admin email management was included in the full backend regression run.

## Verification

- Backend Ruff: passed.
- Backend full suite: **105 passed, 1 skipped**.
- OCR-specific suite: **6 passed**.
- Frontend TypeScript check: passed after the Zod 4 compatibility update.
- Frontend production dependency audit: **no known vulnerabilities** after dependency updates.
- Production build: **passed** with Next.js 16.4.6 using the isolated verification output directory. Webpack compilation, TypeScript, page generation, and trace collection completed.
- Local frontend and backend health endpoints returned HTTP 200 after package updates.
- Installed Tesseract 5.5.3 and configured the official Vietnamese `vie` trained data locally alongside `eng` and `osd`.
- Ran actual OCR through the local API on locally generated Vietnamese CCCD and BHYT sample images. It extracted the sample identity, name, birth date and insurance validity/number at 93.8–96.0% confidence; raw OCR text was not present in the API response.
- Corrected the parser so numeric values on an insurance card are not classified as a national ID; OCR focused tests now report **7 passed**.
- Diagnosed the two supplied low-resolution card photos locally. The latest best-model run reads the visible birth dates, the first card's 12-digit ID and expiry, and marks the extracted fields low-confidence; the second card's ID is obscured by a finger and is left blank. The OCR name text still differs from the visible name in both photos, so staff must correct it before saving.
- Added multi-mode OCR (sparse and block segmentation), image sharpening, additional Vietnamese birth-date label variants, conservative rejection of numeric strings as names, and a 120-second browser OCR request timeout.
- Started an updated local frontend/backend pair on ports 3001/8001 so the updated source is available without replacing the existing sessions. The frontend/backend health checks returned HTTP 200.

## Environment limitations and operational notes

- OCR was verified with generated samples and the two user-supplied photos. Recognition remains imperfect on blurry, textured or obstructed photos; review/correct every field, especially the name, before saving.
- The running backend process was started before the final parser correction; its restart was blocked by the execution policy. The source and tests contain the correction, but restart the backend once to load it into the already-running service.
- The installed trained-data files are ignored by Git under `backend/tessdata/*.traineddata`; a fresh Windows setup must install Tesseract and provide `vie`/`eng` data or use the configured Docker image.
- Build output uses `frontend/.next-verification`; the normal development server remains on `frontend/.next`.
- The remaining 26 advisories from an earlier audit were resolved by updates or moving development-only tooling out of production dependencies; the final production audit reported no known vulnerabilities.
- The public Quick Tunnel is temporary and only remains available while local services and the tunnel process run.
- Creating a new Cloudflare Quick Tunnel for the updated 3001 instance was rate-limited (HTTP 429); use `http://localhost:3001` locally until a tunnel can be created.
- Configure and back up `PII_ENCRYPTION_KEY` securely before storing real identity documents. Losing or rotating this key without migration makes encrypted records unreadable and changes duplicate-check hashes.
- No real patient images or real SMTP campaign were used during testing.
