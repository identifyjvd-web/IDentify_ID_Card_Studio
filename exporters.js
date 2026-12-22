/* IDentify° ID Card Studio — JPG, PDF & Real Layered PSD Exporters (Single + Bulk + A4) */
(function (global) {
    'use strict';

    function triggerDownload(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            a.remove();
            URL.revokeObjectURL(url);
        }, 1200);
    }

    function canvasToBlob(canvas, type, quality) {
        return new Promise((resolve, reject) => {
            canvas.toBlob(blob => {
                if (blob) resolve(blob);
                else reject(new Error('Image export failed'));
            }, type || 'image/jpeg', quality !== undefined ? quality : 0.95);
        });
    }

    function recordFileBase(rec, index, prefix) {
        const safe = (s) => global.IDCardDataEngine.sanitizeFilename(s);
        const sn = safe(rec['Sn'] || String(index + 1).padStart(3, '0'));
        const name = safe(rec['Student Name'] || 'Student');
        const cls = safe(rec['Class'] || '');
        return `${prefix ? prefix + '_' : ''}${sn}_${cls ? cls + '_' : ''}${name}`;
    }

    function yieldTick() {
        return new Promise(r => setTimeout(r, 0));
    }

    function getSides(includeBack) {
        return includeBack ? ['front', 'back'] : ['front'];
    }

    function psdBytesToBlob(psdTree) {
        if (!global.agPsd || typeof global.agPsd.writePsdUint8Array !== 'function') {
            throw new Error('ag-psd लाइब्रेरी लोड नहीं हुई।');
        }
        const bytes = global.agPsd.writePsdUint8Array(psdTree, {
            generateThumbnail: true,
            invalidateTextLayers: false
        });
        return new Blob([bytes], { type: 'application/octet-stream' });
    }

    /* ============ JPG EXPORTS ============ */
    async function exportSingleJpg(tpl, rec, schoolMeta, opts) {
        const dpi = Number(opts.dpi) || 300;
        const quality = Number(opts.quality) || 0.95;
        const side = opts.side || 'front';
        const canvas = await global.IDCardRenderer.renderCardToCanvas(tpl, rec, schoolMeta, { dpi, side });
        const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
        const fileName = `${recordFileBase(rec, 0, 'ID')}${side === 'back' ? '_Back' : ''}.jpg`;
        triggerDownload(blob, fileName);
        return { fileName, count: 1 };
    }

    async function exportBulkJpgZip(tpl, records, schoolMeta, opts, onProgress) {
        const dpi = Number(opts.dpi) || 300;
        const quality = Number(opts.quality) || 0.95;
        const sides = getSides(opts.includeBack);
        const zip = new global.JSZip();
        const schoolCode = global.IDCardDataEngine.sanitizeFilename(schoolMeta.code || 'ID');
        const totalSteps = records.length * sides.length;
        let done = 0;

        for (let i = 0; i < records.length; i++) {
            const rec = records[i];
            const base = recordFileBase(rec, i, 'ID');
            for (const side of sides) {
                if (opts.isCancelled && opts.isCancelled()) throw new Error('Export cancelled');
                done++;
                onProgress && onProgress(`JPG तैयार हो रहा है (${done}/${totalSteps}): ${rec['Student Name'] || ''}`, Math.round((done / totalSteps) * 90));
                const canvas = await global.IDCardRenderer.renderCardToCanvas(tpl, rec, schoolMeta, { dpi, side });
                const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
                const folder = sides.length > 1 ? (side === 'back' ? 'Back/' : 'Front/') : '';
                zip.file(`${folder}${base}${side === 'back' ? '_Back' : ''}.jpg`, blob);
                if (done % 4 === 0) await yieldTick();
            }
        }

        onProgress && onProgress('ZIP फ़ाइल पैक हो रही है...', 94);
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const fileName = `${schoolCode}_ID_Cards_JPG_${records.length}.zip`;
        triggerDownload(zipBlob, fileName);
        onProgress && onProgress('डाउनलोड तैयार है!', 100);
        return { fileName, count: records.length };
    }

    async function exportA4Jpg(tpl, records, schoolMeta, a4Cfg, opts, onProgress) {
        const dpi = Number(opts.dpi) || 300;
        const quality = Number(opts.quality) || 0.95;
        const sides = getSides(opts.includeBack);
        const layout = global.IDCardRenderer.computeA4Layout(tpl.widthMm, tpl.heightMm, a4Cfg);
        const pages = Math.max(1, Math.ceil(records.length / layout.perPage));
        const schoolCode = global.IDCardDataEngine.sanitizeFilename(schoolMeta.code || 'ID');

        if (pages === 1 && sides.length === 1) {
            onProgress && onProgress('A4 JPG शीट बन रही है...', 50);
            const { canvas } = await global.IDCardRenderer.renderA4SheetToCanvas(tpl, records, schoolMeta, a4Cfg, {
                dpi,
                side: 'front',
                sheetLabel: opts.showSheetFooter ? `${schoolMeta.name || ''} • Sheet 1/1 • ${records.length} Cards` : ''
            });
            const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
            const fileName = `${schoolCode}_A4_Sheet_01.jpg`;
            triggerDownload(blob, fileName);
            onProgress && onProgress('डाउनलोड तैयार है!', 100);
            return { fileName, count: records.length, pages: 1 };
        }

        const zip = new global.JSZip();
        const total = pages * sides.length;
        let step = 0;

        for (let p = 0; p < pages; p++) {
            const slice = records.slice(p * layout.perPage, (p + 1) * layout.perPage);
            for (const side of sides) {
                if (opts.isCancelled && opts.isCancelled()) throw new Error('Export cancelled');
                step++;
                onProgress && onProgress(`A4 JPG शीट ${p + 1}/${pages} (${side === 'back' ? 'पीछे' : 'आगे'})...`, Math.round((step / total) * 90));
                const { canvas } = await global.IDCardRenderer.renderA4SheetToCanvas(tpl, slice, schoolMeta, a4Cfg, {
                    dpi,
                    side,
                    sheetLabel: opts.showSheetFooter ? `${schoolMeta.name || ''} • Sheet ${p + 1}/${pages} (${side.toUpperCase()}) • ${slice.length} Cards` : ''
                });
                const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
                const suffix = sides.length > 1 ? `_${side === 'back' ? 'Back' : 'Front'}` : '';
                zip.file(`${schoolCode}_A4_Page_${String(p + 1).padStart(2, '0')}${suffix}.jpg`, blob);
                await yieldTick();
            }
        }

        onProgress && onProgress('ZIP फ़ाइल बन रही है...', 94);
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const fileName = `${schoolCode}_A4_JPG_${pages}Pages_${records.length}Cards.zip`;
        triggerDownload(zipBlob, fileName);
        onProgress && onProgress('डाउनलोड तैयार है!', 100);
        return { fileName, count: records.length, pages };
    }

    /* ============ PDF EXPORTS ============ */
    async function exportSinglePdf(tpl, rec, schoolMeta, opts) {
        if (!global.jspdf || !global.jspdf.jsPDF) throw new Error('jsPDF लाइब्रेरी लोड नहीं हुई।');
        const { jsPDF } = global.jspdf;
        const dpi = Number(opts.dpi) || 300;
        const sides = getSides(opts.includeBack);
        const orient = tpl.widthMm > tpl.heightMm ? 'landscape' : 'portrait';

        const pdf = new jsPDF({
            orientation: orient,
            unit: 'mm',
            format: [tpl.widthMm, tpl.heightMm],
            compress: true
        });

        for (let i = 0; i < sides.length; i++) {
            if (i > 0) pdf.addPage([tpl.widthMm, tpl.heightMm], orient);
            const canvas = await global.IDCardRenderer.renderCardToCanvas(tpl, rec, schoolMeta, { dpi, side: sides[i] });
            const imgData = canvas.toDataURL('image/jpeg', 0.96);
            pdf.addImage(imgData, 'JPEG', 0, 0, tpl.widthMm, tpl.heightMm, undefined, 'FAST');
        }

        const fileName = `${recordFileBase(rec, 0, 'ID')}.pdf`;
        pdf.save(fileName);
        return { fileName, count: 1 };
    }

    async function exportBulkPdf(tpl, records, schoolMeta, opts, onProgress) {
        if (!global.jspdf || !global.jspdf.jsPDF) throw new Error('jsPDF लाइब्रेरी लोड नहीं हुई।');
        const { jsPDF } = global.jspdf;
        const dpi = Number(opts.dpi) || 300;
        const sides = getSides(opts.includeBack);
        const orient = tpl.widthMm > tpl.heightMm ? 'landscape' : 'portrait';
        const schoolCode = global.IDCardDataEngine.sanitizeFilename(schoolMeta.code || 'ID');

        const pdf = new jsPDF({
            orientation: orient,
            unit: 'mm',
            format: [tpl.widthMm, tpl.heightMm],
            compress: true
        });

        const total = records.length * sides.length;
        let done = 0;
        let first = true;

        for (let i = 0; i < records.length; i++) {
            const rec = records[i];
            for (const side of sides) {
                if (opts.isCancelled && opts.isCancelled()) throw new Error('Export cancelled');
                done++;
                onProgress && onProgress(`PDF पेज तैयार हो रहा है (${done}/${total}): ${rec['Student Name'] || ''}`, Math.round((done / total) * 92));
                if (!first) pdf.addPage([tpl.widthMm, tpl.heightMm], orient);
                first = false;
                const canvas = await global.IDCardRenderer.renderCardToCanvas(tpl, rec, schoolMeta, { dpi, side });
                const imgData = canvas.toDataURL('image/jpeg', 0.95);
                pdf.addImage(imgData, 'JPEG', 0, 0, tpl.widthMm, tpl.heightMm, undefined, 'FAST');
                if (done % 4 === 0) await yieldTick();
            }
        }

        onProgress && onProgress('PDF सेव हो रही है...', 96);
        const fileName = `${schoolCode}_ID_Cards_Single_${records.length}.pdf`;
        pdf.save(fileName);
        onProgress && onProgress('डाउनलोड तैयार है!', 100);
        return { fileName, count: records.length };
    }

    async function exportA4Pdf(tpl, records, schoolMeta, a4Cfg, opts, onProgress) {
        if (!global.jspdf || !global.jspdf.jsPDF) throw new Error('jsPDF लाइब्रेरी लोड नहीं हुई।');
        const { jsPDF } = global.jspdf;
        const dpi = Number(opts.dpi) || 300;
        const sides = getSides(opts.includeBack);
        const layout = global.IDCardRenderer.computeA4Layout(tpl.widthMm, tpl.heightMm, a4Cfg);
        const pages = Math.max(1, Math.ceil(records.length / layout.perPage));
        const orient = a4Cfg && a4Cfg.pageOrientation === 'landscape' ? 'landscape' : 'portrait';
        const schoolCode = global.IDCardDataEngine.sanitizeFilename(schoolMeta.code || 'ID');

        const pdf = new jsPDF({
            orientation: orient,
            unit: 'mm',
            format: 'a4',
            compress: true
        });

        const total = pages * sides.length;
        let step = 0;
        let first = true;

        for (let p = 0; p < pages; p++) {
            const slice = records.slice(p * layout.perPage, (p + 1) * layout.perPage);
            for (const side of sides) {
                if (opts.isCancelled && opts.isCancelled()) throw new Error('Export cancelled');
                step++;
                onProgress && onProgress(`A4 PDF पेज ${p + 1}/${pages} (${side === 'back' ? 'पीछे' : 'आगे'})...`, Math.round((step / total) * 92));
                if (!first) pdf.addPage('a4', orient);
                first = false;
                const { canvas } = await global.IDCardRenderer.renderA4SheetToCanvas(tpl, slice, schoolMeta, a4Cfg, {
                    dpi,
                    side,
                    sheetLabel: opts.showSheetFooter ? `${schoolMeta.name || ''} • Sheet ${p + 1}/${pages} (${side.toUpperCase()}) • ${slice.length} Cards` : ''
                });
                const imgData = canvas.toDataURL('image/jpeg', 0.95);
                pdf.addImage(imgData, 'JPEG', 0, 0, layout.pageW, layout.pageH, undefined, 'FAST');
                await yieldTick();
            }
        }

        onProgress && onProgress('A4 PDF सेव हो रही है...', 96);
        const fileName = `${schoolCode}_A4_Print_${pages}Pages_${records.length}Cards.pdf`;
        pdf.save(fileName);
        onProgress && onProgress('डाउनलोड तैयार है!', 100);
        return { fileName, count: records.length, pages };
    }

    /* ============ REAL LAYERED PSD EXPORTS ============ */
    async function exportSinglePsd(tpl, rec, schoolMeta, opts) {
        const dpi = Number(opts.dpi) || 300;
        const side = opts.side || 'front';
        const psdTree = await global.IDCardRenderer.buildSingleCardPsdTree(tpl, rec, schoolMeta, { dpi, side });
        const blob = psdBytesToBlob(psdTree);
        const fileName = `${recordFileBase(rec, 0, 'ID')}${side === 'back' ? '_Back' : ''}.psd`;
        triggerDownload(blob, fileName);
        return { fileName, count: 1 };
    }

    async function exportBulkPsdZip(tpl, records, schoolMeta, opts, onProgress) {
        const dpi = Number(opts.dpi) || 300;
        const sides = getSides(opts.includeBack);
        const zip = new global.JSZip();
        const schoolCode = global.IDCardDataEngine.sanitizeFilename(schoolMeta.code || 'ID');
        const total = records.length * sides.length;
        let done = 0;

        for (let i = 0; i < records.length; i++) {
            const rec = records[i];
            const base = recordFileBase(rec, i, 'ID');
            for (const side of sides) {
                if (opts.isCancelled && opts.isCancelled()) throw new Error('Export cancelled');
                done++;
                onProgress && onProgress(`लेयर वाली PSD बन रही है (${done}/${total}): ${rec['Student Name'] || ''}`, Math.round((done / total) * 88));
                const psdTree = await global.IDCardRenderer.buildSingleCardPsdTree(tpl, rec, schoolMeta, { dpi, side });
                const blob = psdBytesToBlob(psdTree);
                const folder = sides.length > 1 ? (side === 'back' ? 'Back/' : 'Front/') : '';
                zip.file(`${folder}${base}${side === 'back' ? '_Back' : ''}.psd`, blob);
                await yieldTick();
            }
        }

        onProgress && onProgress('PSD ZIP पैक हो रही है...', 94);
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const fileName = `${schoolCode}_ID_Cards_Layered_PSD_${records.length}.zip`;
        triggerDownload(zipBlob, fileName);
        onProgress && onProgress('डाउनलोड तैयार है!', 100);
        return { fileName, count: records.length };
    }

    async function exportA4Psd(tpl, records, schoolMeta, a4Cfg, opts, onProgress) {
        const dpi = Number(opts.dpi) || 300;
        const sides = getSides(opts.includeBack);
        const layout = global.IDCardRenderer.computeA4Layout(tpl.widthMm, tpl.heightMm, a4Cfg);
        const pages = Math.max(1, Math.ceil(records.length / layout.perPage));
        const schoolCode = global.IDCardDataEngine.sanitizeFilename(schoolMeta.code || 'ID');

        if (pages === 1 && sides.length === 1) {
            onProgress && onProgress('लेयर वाली A4 PSD बन रही है (हर कार्ड अलग फ़ोल्डर में)...', 45);
            const psdTree = await global.IDCardRenderer.buildA4SheetPsdTree(tpl, records, schoolMeta, a4Cfg, { dpi, side: 'front' });
            await yieldTick();
            onProgress && onProgress('PSD फ़ाइल सेव हो रही है...', 85);
            const blob = psdBytesToBlob(psdTree);
            const fileName = `${schoolCode}_A4_Layered_Sheet_01.psd`;
            triggerDownload(blob, fileName);
            onProgress && onProgress('डाउनलोड तैयार है!', 100);
            return { fileName, count: records.length, pages: 1 };
        }

        const zip = new global.JSZip();
        const total = pages * sides.length;
        let step = 0;

        for (let p = 0; p < pages; p++) {
            const slice = records.slice(p * layout.perPage, (p + 1) * layout.perPage);
            for (const side of sides) {
                if (opts.isCancelled && opts.isCancelled()) throw new Error('Export cancelled');
                step++;
                onProgress && onProgress(`A4 PSD शीट ${p + 1}/${pages} (${side === 'back' ? 'पीछे' : 'आगे'})...`, Math.round((step / total) * 88));
                const psdTree = await global.IDCardRenderer.buildA4SheetPsdTree(tpl, slice, schoolMeta, a4Cfg, { dpi, side });
                const blob = psdBytesToBlob(psdTree);
                const suffix = sides.length > 1 ? `_${side === 'back' ? 'Back' : 'Front'}` : '';
                zip.file(`${schoolCode}_A4_Layered_Page_${String(p + 1).padStart(2, '0')}${suffix}.psd`, blob);
                await yieldTick();
            }
        }

        onProgress && onProgress('A4 PSD ZIP पैक हो रही है...', 94);
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const fileName = `${schoolCode}_A4_Layered_PSD_${pages}Pages_${records.length}Cards.zip`;
        triggerDownload(zipBlob, fileName);
        onProgress && onProgress('डाउनलोड तैयार है!', 100);
        return { fileName, count: records.length, pages };
    }

    global.IDCardExporters = {
        exportSingleJpg,
        exportBulkJpgZip,
        exportA4Jpg,
        exportSinglePdf,
        exportBulkPdf,
        exportA4Pdf,
        exportSinglePsd,
        exportBulkPsdZip,
        exportA4Psd
    };
})(window);
