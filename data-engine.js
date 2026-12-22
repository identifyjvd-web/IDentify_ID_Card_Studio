/* IDentify° ID Card Studio — Data Import, Matching & Integration Engine */
(function (global) {
    'use strict';

    const STANDARD_FIELDS = [
        'Sn', 'Id No', 'Student Name', 'Father Name', 'Mother Name',
        'Class', 'Section', 'Roll No', 'Admission No', 'DOB',
        'Gender', 'Mobile', 'Aadhar', 'Blood Group', 'Address',
        'Designation', 'School Name', 'Status'
    ];

    const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp']);

    function stripExt(name) {
        return String(name || '').replace(/\.[^.\/\\]+$/, '');
    }

    function baseName(path) {
        const s = String(path || '').replace(/\\/g, '/');
        const idx = s.lastIndexOf('/');
        return idx >= 0 ? s.slice(idx + 1) : s;
    }

    function normKey(s) {
        return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    }

    function sanitizeFilename(s) {
        return String(s || 'card')
            .replace(/[^\p{L}\p{N}_-]+/gu, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 64) || 'card';
    }

    function formatExcelValue(val) {
        if (val === null || val === undefined) return '';
        if (val instanceof Date && !isNaN(val.getTime())) {
            const dd = String(val.getDate()).padStart(2, '0');
            const mm = String(val.getMonth() + 1).padStart(2, '0');
            return `${dd}-${mm}-${val.getFullYear()}`;
        }
        return String(val).trim();
    }

    /**
     * Converts either an IDentify° Excel row OR a raw Supabase/JS record object
     * into a normalized record keeping all original columns intact.
     */
    function normalizeRecord(raw, idx) {
        const r = Object.assign({}, raw || {});
        const pick = (keys) => {
            for (const k of keys) {
                if (r[k] !== undefined && r[k] !== null && String(r[k]).trim() !== '') {
                    return formatExcelValue(r[k]);
                }
            }
            return '';
        };

        const out = {};
        Object.keys(r).forEach(k => {
            if (k.startsWith('_')) {
                out[k] = r[k];
            } else {
                out[k] = formatExcelValue(r[k]);
            }
        });

        const isStaff = Boolean(
            r._isStaff ||
            r.recordType === 'staff' ||
            String(pick(['Class', 'sclass', 'class'])).toLowerCase() === 'staff'
        );

        out['Sn'] = pick(['Sn', 'sn', 'SN', 'S.No', 'Serial No']) || String(idx + 1);
        out['Id No'] = pick(['Id No', 'ID No', 'ID', 'id', 'id_no']) || out['Sn'];
        out['Student Name'] = pick(['Student Name', 'studentName', 'Name', 'name', 'Staff Name', 'staffName']);
        out['Father Name'] = pick(['Father Name', 'fatherName', 'Father / Husband Name', 'fatherHusbandName', 'Father/Husband Name']);
        out['Mother Name'] = pick(['Mother Name', 'motherName']);
        out['Class'] = isStaff ? 'Staff' : pick(['Class', 'sclass', 'class', 'Grade']);
        out['Section'] = isStaff ? '' : pick(['Section', 'section']);
        out['Roll No'] = isStaff ? '' : pick(['Roll No', 'rollNo', 'roll_no', 'Roll']);
        out['Admission No'] = isStaff ? '' : pick(['Admission No', 'admissionNo', 'admission_no', 'Adm No']);
        out['DOB'] = pick(['DOB', 'dob', 'Date of Birth']);
        out['Gender'] = pick(['Gender', 'gender']);
        out['Mobile'] = pick(['Mobile', 'mobile', 'Phone', 'phone', 'Contact']);
        out['Aadhar'] = pick(['Aadhar', 'aadhar', 'aadhaar', 'Aadhaar']);
        out['Blood Group'] = pick(['Blood Group', 'bloodGroup', 'blood_group', 'Blood']);
        out['Address'] = pick(['Address', 'address']);
        out['Designation'] = isStaff ? pick(['Designation', 'staff_designation', 'designation']) : pick(['Designation', 'designation']);
        out['School Name'] = pick(['School Name', 'schoolName', 'school_name', 'School']);
        out['Status'] = pick(['Status', 'status']) || 'Verified';

        out._isStaff = isStaff;
        out._uid = `rec_${idx}_${normKey(out['Id No']) || idx}`;
        out._photoName = pick(['Photo Name', 'photoName', 'fileName', 'photo_name']);
        out._qrName = pick(['QR File', 'qrFile', 'qr_file', 'QR Name']);

        if (!out._photoUrl) {
            const directPhoto = (r.photoData && String(r.photoData).startsWith('data:image'))
                ? r.photoData
                : (r.docUrl || r.photoUrl || r.Photo || r['Photo Link'] || '');
            if (directPhoto && /^(data:image|blob:|https?:\/\/)/i.test(String(directPhoto))) {
                out._photoUrl = String(directPhoto);
            }
        }
        return out;
    }

    function buildImageIndex(entries) {
        // entries: [{ path, url }]
        const byExact = new Map();
        const byBase = new Map();
        const byNorm = new Map();
        const byNormNoQr = new Map();

        entries.forEach(e => {
            const b = baseName(e.path).toLowerCase();
            const s = stripExt(b);
            const n = normKey(s);
            const nNoQr = normKey(s.replace(/^qr[_\-\s]+/i, ''));
            if (!byExact.has(e.path.toLowerCase())) byExact.set(e.path.toLowerCase(), e.url);
            if (!byBase.has(b)) byBase.set(b, e.url);
            if (n && !byNorm.has(n)) byNorm.set(n, e.url);
            if (nNoQr && !byNormNoQr.has(nNoQr)) byNormNoQr.set(nNoQr, e.url);
        });

        return {
            entries,
            find(candidates) {
                for (const raw of candidates) {
                    if (!raw) continue;
                    const s = String(raw).trim();
                    if (!s) continue;
                    const sl = s.toLowerCase();
                    if (byExact.has(sl)) return byExact.get(sl);
                    const b = baseName(sl);
                    if (byBase.has(b)) return byBase.get(b);
                    const n = normKey(stripExt(b));
                    if (n && byNorm.has(n)) return byNorm.get(n);
                    const nNoQr = normKey(stripExt(b).replace(/^qr[_\-\s]+/i, ''));
                    if (nNoQr && byNormNoQr.has(nNoQr)) return byNormNoQr.get(nNoQr);
                }
                return '';
            }
        };
    }

    function matchImagesToRecords(records, photoIndex, qrIndex) {
        let matchedPhotos = 0;
        let matchedQrs = 0;

        records.forEach(rec => {
            const safeClass = (rec['Class'] || '').replace(/[^a-zA-Z0-9\s]/g, '_').trim();
            const safeName = (rec['Student Name'] || '').replace(/[^a-zA-Z0-9\s]/g, '_').trim();
            const candidates = [
                rec._photoName,
                rec['Id No'],
                rec['Sn'],
                rec['Admission No'],
                rec['Roll No'] ? `${safeClass}_${rec['Roll No']}` : '',
                `${safeClass}_${safeName}`,
                rec['Student Name']
            ].filter(Boolean);

            if (!rec._photoUrl && photoIndex) {
                const found = photoIndex.find(candidates);
                if (found) {
                    rec._photoUrl = found;
                }
            }
            if (rec._photoUrl) matchedPhotos++;

            const qrCandidates = [
                rec._qrName,
                rec._qrName ? `QR_${rec._qrName}` : '',
                rec._photoName,
                rec['Id No'],
                rec['Sn'],
                `${safeClass}_${safeName}`
            ].filter(Boolean);

            if (!rec._qrUrl && qrIndex) {
                const foundQr = qrIndex.find(qrCandidates);
                if (foundQr) {
                    rec._qrUrl = foundQr;
                }
            }
            if (rec._qrUrl) matchedQrs++;
        });

        return { matchedPhotos, matchedQrs };
    }

    function extractRowsFromWorkbook(wb) {
        const sheetNames = wb.SheetNames || [];
        let rows = [];
        let usedSheet = '';

        // Prefer IDentify°'s "Completed_Data" sheet if present
        const completedName = sheetNames.find(n => n.toLowerCase() === 'completed_data');
        const mainSheet = completedName || sheetNames[0];

        if (mainSheet) {
            usedSheet = mainSheet;
            const rawMain = global.XLSX.utils.sheet_to_json(wb.Sheets[mainSheet], { defval: '', raw: false });
            rows = rows.concat(rawMain);
        }

        // Include Staff sheet if records aren't already in mainSheet
        const staffName = sheetNames.find(n => n.toLowerCase() === 'staff');
        if (staffName && staffName !== mainSheet) {
            const rawStaff = global.XLSX.utils.sheet_to_json(wb.Sheets[staffName], { defval: '', raw: false });
            const existingIds = new Set(rows.map(r => String(r['Id No'] || r['ID'] || '').trim()).filter(Boolean));
            rawStaff.forEach(sr => {
                const sid = String(sr['Id No'] || sr['ID'] || '').trim();
                if (!sid || !existingIds.has(sid)) {
                    sr._isStaff = true;
                    rows.push(sr);
                }
            });
        }

        // Filter out completely empty rows
        rows = rows.filter(r => Object.values(r).some(v => String(v || '').trim() !== ''));
        return { rows, usedSheet, sheetNames };
    }

    function inferSchoolMeta(records, fallbackCode) {
        const firstWithSchool = records.find(r => r['School Name']);
        const name = firstWithSchool ? firstWithSchool['School Name'] : '';
        return {
            name: name || (fallbackCode ? `${fallbackCode} School` : 'School Name'),
            code: fallbackCode || (name ? name.split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 8) : 'SCH')
        };
    }

    function detectColumns(records) {
        const cols = new Set(STANDARD_FIELDS);
        records.forEach(r => {
            Object.keys(r).forEach(k => {
                if (k.startsWith('_')) return;
                if (k === 'Photo Name' || k === 'QR File' || k === 'Photo Link') return;
                cols.add(k);
            });
        });
        return Array.from(cols);
    }

    function blobToDataUrl(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(reader.error || new Error('File read error'));
            reader.readAsDataURL(blob);
        });
    }

    function getMimeFromExt(path) {
        const ext = (path.split('.').pop() || '').toLowerCase();
        if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
        if (ext === 'png') return 'image/png';
        if (ext === 'webp') return 'image/webp';
        if (ext === 'gif') return 'image/gif';
        if (ext === 'bmp') return 'image/bmp';
        return 'application/octet-stream';
    }

    async function parseZipFile(file, onProgress) {
        if (!global.JSZip || !global.XLSX) {
            throw new Error('JSZip या XLSX लाइब्रेरी लोड नहीं हुई।');
        }
        onProgress && onProgress('ZIP फ़ाइल पढ़ी जा रही है...', 10);
        const zip = await global.JSZip.loadAsync(file);

        const allPaths = Object.keys(zip.files).filter(p => !zip.files[p].dir);
        const excelPath = allPaths.find(p => /\.(xlsx|xls|csv)$/i.test(p) && !baseName(p).startsWith('~$'));
        if (!excelPath) {
            throw new Error('इस ZIP में कोई Excel (.xlsx/.xls/.csv) फ़ाइल नहीं मिली।');
        }

        onProgress && onProgress(`Excel पढ़ी जा रही है: ${baseName(excelPath)}`, 25);
        const excelBuf = await zip.files[excelPath].async('arraybuffer');
        const wb = global.XLSX.read(excelBuf, { type: 'array', cellDates: true });
        const { rows, usedSheet } = extractRowsFromWorkbook(wb);

        const photoEntries = [];
        const qrEntries = [];
        const imgPaths = allPaths.filter(p => {
            const ext = (p.split('.').pop() || '').toLowerCase();
            return IMAGE_EXTS.has(ext) && !baseName(p).startsWith('.');
        });

        for (let i = 0; i < imgPaths.length; i++) {
            const p = imgPaths[i];
            if (i % 15 === 0) {
                onProgress && onProgress(`इमेजेज़ लोड हो रही हैं (${i + 1}/${imgPaths.length})...`, 35 + Math.round((i / Math.max(1, imgPaths.length)) * 55));
                await new Promise(r => setTimeout(r, 0));
            }
            const blobRaw = await zip.files[p].async('blob');
            const typedBlob = new Blob([blobRaw], { type: getMimeFromExt(p) });
            const url = URL.createObjectURL(typedBlob);
            const lp = p.toLowerCase();
            const isQr = lp.includes('qr_code') || lp.includes('/qr/') || baseName(lp).startsWith('qr_');
            if (isQr) {
                qrEntries.push({ path: p, url });
            } else {
                photoEntries.push({ path: p, url });
            }
        }

        const records = rows.map((r, i) => normalizeRecord(r, i));
        const { matchedPhotos, matchedQrs } = matchImagesToRecords(
            records,
            buildImageIndex(photoEntries),
            buildImageIndex(qrEntries)
        );

        const codeMatch = baseName(excelPath).match(/Data_Export_([A-Za-z0-9_-]+)/i);
        const schoolMeta = inferSchoolMeta(records, codeMatch ? codeMatch[1].toUpperCase() : '');

        onProgress && onProgress('डेटा तैयार है!', 100);
        return {
            records,
            columns: detectColumns(records),
            schoolMeta,
            stats: {
                source: 'zip',
                fileName: file.name,
                sheet: usedSheet,
                total: records.length,
                matchedPhotos,
                matchedQrs,
                totalPhotosInFile: photoEntries.length,
                totalQrsInFile: qrEntries.length
            },
            objectUrls: photoEntries.concat(qrEntries).map(e => e.url)
        };
    }

    async function parseExcelFile(file) {
        if (!global.XLSX) throw new Error('XLSX लाइब्रेरी लोड नहीं हुई।');
        const buf = await file.arrayBuffer();
        const wb = global.XLSX.read(buf, { type: 'array', cellDates: true });
        const { rows, usedSheet } = extractRowsFromWorkbook(wb);
        const records = rows.map((r, i) => normalizeRecord(r, i));
        const schoolMeta = inferSchoolMeta(records, '');
        return {
            records,
            columns: detectColumns(records),
            schoolMeta,
            stats: {
                source: 'excel',
                fileName: file.name,
                sheet: usedSheet,
                total: records.length,
                matchedPhotos: records.filter(r => r._photoUrl).length,
                matchedQrs: 0
            },
            objectUrls: []
        };
    }

    function attachImageFilesToRecords(records, fileList) {
        const photoEntries = [];
        const qrEntries = [];
        const objectUrls = [];

        Array.from(fileList || []).forEach(f => {
            const ext = (f.name.split('.').pop() || '').toLowerCase();
            if (!IMAGE_EXTS.has(ext)) return;
            const path = f.webkitRelativePath || f.name;
            const url = URL.createObjectURL(f);
            objectUrls.push(url);
            const lp = path.toLowerCase();
            const isQr = lp.includes('qr_code') || lp.includes('/qr/') || baseName(lp).startsWith('qr_');
            if (isQr) qrEntries.push({ path, url });
            else photoEntries.push({ path, url });
        });

        const photoIndex = buildImageIndex(photoEntries);
        const qrIndex = buildImageIndex(qrEntries);
        const { matchedPhotos, matchedQrs } = matchImagesToRecords(records, photoIndex, qrIndex);
        return { matchedPhotos, matchedQrs, addedImages: objectUrls.length, objectUrls };
    }

    function buildQrPayload(rec, schoolMeta) {
        const lines = [];
        const schoolName = rec['School Name'] || (schoolMeta && schoolMeta.name) || '';
        if (schoolName) lines.push(`School: ${schoolName}`);
        if (rec['Sn']) lines.push(`SN: ${rec['Sn']}`);
        if (rec['Id No']) lines.push(`ID: ${rec['Id No']}`);
        if (rec['Student Name']) lines.push(`${rec._isStaff ? 'Staff' : 'Name'}: ${rec['Student Name']}`);
        if (rec['Father Name']) lines.push(`Father: ${rec['Father Name']}`);
        if (rec['Class']) lines.push(`${rec._isStaff ? 'Designation' : 'Class'}: ${rec['Class']}${rec['Section'] ? '-' + rec['Section'] : ''}`);
        if (rec['Roll No']) lines.push(`Roll: ${rec['Roll No']}`);
        if (rec['DOB']) lines.push(`DOB: ${rec['DOB']}`);
        if (rec['Mobile']) lines.push(`Mobile: ${rec['Mobile']}`);
        if (rec['Blood Group']) lines.push(`Blood: ${rec['Blood Group']}`);
        if (rec['Address']) lines.push(`Address: ${rec['Address']}`);
        return lines.join('\n') || String(rec['Id No'] || rec['Student Name'] || 'IDentify');
    }

    const qrCache = new Map();
    function generateQrDataUrl(rec, schoolMeta, pxSize) {
        const size = Math.max(120, Math.min(800, Math.round(pxSize || 300)));
        const payload = buildQrPayload(rec, schoolMeta);
        const key = `${size}|${payload}`;
        if (qrCache.has(key)) return qrCache.get(key);
        if (!global.QRious) return '';
        try {
            const canvas = document.createElement('canvas');
            new global.QRious({
                element: canvas,
                value: payload,
                size,
                level: 'M',
                padding: 8,
                background: '#ffffff',
                foreground: '#0f172a'
            });
            const url = canvas.toDataURL('image/png');
            if (qrCache.size > 400) qrCache.clear();
            qrCache.set(key, url);
            return url;
        } catch (err) {
            return '';
        }
    }

    function getRecordClasses(records) {
        const set = new Set();
        records.forEach(r => {
            if (r['Class']) set.add(r['Class']);
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    }

    global.IDCardDataEngine = {
        STANDARD_FIELDS,
        normalizeRecord,
        detectColumns,
        parseZipFile,
        parseExcelFile,
        attachImageFilesToRecords,
        generateQrDataUrl,
        buildQrPayload,
        getRecordClasses,
        sanitizeFilename,
        blobToDataUrl
    };
})(window);
