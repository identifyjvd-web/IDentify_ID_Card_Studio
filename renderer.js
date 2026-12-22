/* IDentify° ID Card Studio — Exact mm-to-px Print Renderer & PSD Layer Tree Builder */
(function (global) {
    'use strict';

    const MM_PER_INCH = 25.4;
    const PT_PER_INCH = 72;

    function mmToPx(mm, dpi) {
        return (Number(mm) * Number(dpi)) / MM_PER_INCH;
    }

    function ptToPx(pt, dpi) {
        return (Number(pt) * Number(dpi)) / PT_PER_INCH;
    }

    const imageCache = new Map();

    function loadImage(url) {
        if (!url) return Promise.resolve(null);
        if (imageCache.has(url)) return imageCache.get(url);

        const p = new Promise((resolve) => {
            const img = new Image();
            if (!/^data:|^blob:/i.test(url)) {
                img.crossOrigin = 'anonymous';
            }
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = url;
        });

        // Keep cache bounded
        if (imageCache.size > 350) {
            const firstKey = imageCache.keys().next().value;
            imageCache.delete(firstKey);
        }
        imageCache.set(url, p);
        return p;
    }

    function resolveElementText(el, rec, schoolMeta) {
        const meta = schoolMeta || {};
        if (el.type === 'text') {
            let txt = String(el.text || '');
            txt = txt.replace(/\{\{SCHOOL_NAME\}\}/gi, meta.name || (rec && rec['School Name']) || 'School Name');
            txt = txt.replace(/\{\{SCHOOL_TAGLINE\}\}/gi, meta.tagline || '');
            txt = txt.replace(/\{\{SCHOOL_ADDRESS\}\}/gi, meta.address || '');
            txt = txt.replace(/\{\{SCHOOL_PHONE\}\}/gi, meta.phone || '');
            txt = txt.replace(/\{\{SESSION\}\}/gi, meta.session || '2026-27');
            txt = txt.replace(/\{\{SCHOOL_CODE\}\}/gi, meta.code || '');
            if (rec) {
                txt = txt.replace(/\{\{([^}]+)\}\}/g, (_, k) => {
                    const key = k.trim();
                    return rec[key] !== undefined ? String(rec[key]) : '';
                });
            }
            return el.uppercase ? txt.toUpperCase() : txt;
        }

        if (el.type === 'field') {
            const fk = el.fieldKey || '';
            let val = '';
            if (rec) {
                if (fk === 'Class' && rec['Class']) {
                    val = rec._isStaff && rec['Designation']
                        ? rec['Designation']
                        : (rec['Section'] ? `${rec['Class']} - ${rec['Section']}` : rec['Class']);
                } else {
                    val = rec[fk] !== undefined ? String(rec[fk]) : '';
                }
            }
            if (!val && el.fallback) val = String(el.fallback);
            if (!val) return '';
            let out = `${el.prefix || ''}${val}${el.suffix || ''}`;
            return el.uppercase ? out.toUpperCase() : out;
        }

        return '';
    }

    function roundRectPath(ctx, x, y, w, h, r) {
        const rr = Math.max(0, Math.min(r, w / 2, h / 2));
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
    }

    function traceShapeClip(ctx, x, y, w, h, shape, radiusPx) {
        if (shape === 'circle') {
            ctx.beginPath();
            ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
            ctx.closePath();
        } else if (shape === 'rounded' && radiusPx > 0) {
            roundRectPath(ctx, x, y, w, h, radiusPx);
        } else {
            ctx.beginPath();
            ctx.rect(x, y, w, h);
            ctx.closePath();
        }
    }

    function drawImageWithFit(ctx, img, x, y, w, h, fit) {
        if (!img) return;
        const iw = img.naturalWidth || img.width || 1;
        const ih = img.naturalHeight || img.height || 1;
        const imgRatio = iw / ih;
        const boxRatio = w / h;

        if (fit === 'contain') {
            let dw = w, dh = h;
            if (imgRatio > boxRatio) {
                dh = w / imgRatio;
            } else {
                dw = h * imgRatio;
            }
            ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
        } else {
            // cover (smart center-top framing for portraits)
            let sx = 0, sy = 0, sw = iw, sh = ih;
            if (imgRatio > boxRatio) {
                sw = ih * boxRatio;
                sx = (iw - sw) / 2;
            } else {
                sh = iw / boxRatio;
                sy = (ih - sh) * 0.22; // keep faces centered nicely
            }
            ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
        }
    }

    function fontStack(family) {
        const clean = String(family || 'Inter').replace(/['"]/g, '');
        return `"${clean}", "Noto Sans Devanagari", "Segoe UI", Arial, sans-serif`;
    }

    function wrapTextLines(ctx, text, maxWidth) {
        const paragraphs = String(text || '').split('\n');
        const lines = [];
        paragraphs.forEach(p => {
            if (!p) {
                lines.push('');
                return;
            }
            const words = p.split(/\s+/);
            let current = words[0] || '';
            for (let i = 1; i < words.length; i++) {
                const candidate = current + ' ' + words[i];
                if (ctx.measureText(candidate).width <= maxWidth) {
                    current = candidate;
                } else {
                    lines.push(current);
                    current = words[i];
                }
            }
            lines.push(current);
        });
        return lines;
    }

    function drawTextBox(ctx, el, text, x, y, w, h, dpi) {
        if (!text) return { usedFontPx: ptToPx(el.fontSize || 8, dpi), lines: [] };
        const weight = el.fontWeight || '600';
        const style = el.italic ? 'italic ' : '';
        const fam = fontStack(el.fontFamily);
        const lineHeightMult = Number(el.lineHeight) || 1.18;
        const maxFontPx = Math.max(4, ptToPx(el.fontSize || 8, dpi));
        const minFontPx = Math.max(3, maxFontPx * 0.56);

        let fontPx = maxFontPx;
        let lines = [];

        const measureAt = (fp) => {
            ctx.font = `${style}${weight} ${fp}px ${fam}`;
            const ls = wrapTextLines(ctx, text, Math.max(4, w - 1));
            const totalH = ls.length * fp * lineHeightMult;
            const maxLineW = ls.reduce((m, line) => Math.max(m, ctx.measureText(line).width), 0);
            return { ls, totalH, maxLineW };
        };

        let res = measureAt(fontPx);
        if (el.autoFit !== false) {
            while ((res.totalH > h * 1.05 || res.maxLineW > w * 1.01) && fontPx > minFontPx) {
                fontPx = Math.max(minFontPx, fontPx * 0.92);
                res = measureAt(fontPx);
            }
        }
        lines = res.ls;

        ctx.save();
        ctx.font = `${style}${weight} ${fontPx}px ${fam}`;
        ctx.fillStyle = el.color || '#0f172a';
        ctx.textBaseline = 'top';
        ctx.textAlign = el.align || 'left';

        const letterSpacingPx = Number(el.letterSpacing) ? ptToPx(Number(el.letterSpacing), dpi) : 0;
        if ('letterSpacing' in ctx && letterSpacingPx) {
            ctx.letterSpacing = `${letterSpacingPx}px`;
        }

        const lineH = fontPx * lineHeightMult;
        const totalH = lines.length * lineH;
        let startY = y;
        if (el.valign === 'middle') startY = y + (h - totalH) / 2;
        else if (el.valign === 'bottom') startY = y + h - totalH;

        let anchorX = x;
        if (el.align === 'center') anchorX = x + w / 2;
        else if (el.align === 'right') anchorX = x + w;

        // Soft clip inside box with small bleed
        ctx.beginPath();
        ctx.rect(x - 2, y - 2, w + 4, h + 4);
        ctx.clip();

        lines.forEach((line, idx) => {
            ctx.fillText(line, anchorX, startY + idx * lineH);
        });
        ctx.restore();

        return { usedFontPx: fontPx, lines };
    }

    async function drawElement(ctx, el, rec, schoolMeta, dpi, opts) {
        if (!el || el.visible === false) return;
        const ox = (opts && opts.offsetX) || 0;
        const oy = (opts && opts.offsetY) || 0;
        const x = mmToPx(el.x, dpi) - ox;
        const y = mmToPx(el.y, dpi) - oy;
        const w = Math.max(1, mmToPx(el.w, dpi));
        const h = Math.max(1, mmToPx(el.h, dpi));

        if (el.type === 'shape') {
            ctx.save();
            ctx.globalAlpha = el.opacity !== undefined ? Number(el.opacity) : 1;
            const rPx = mmToPx(el.radius || 0, dpi);

            if (el.shapeType === 'line') {
                ctx.fillStyle = el.fill || '#cbd5e1';
                ctx.fillRect(x, y, w, Math.max(1, h));
            } else {
                traceShapeClip(ctx, x, y, w, h, el.shapeType === 'ellipse' ? 'circle' : (el.shapeType === 'rounded' ? 'rounded' : 'rect'), rPx);
                if (el.fill) {
                    if (el.fill2) {
                        const grad = ctx.createLinearGradient(x, y, x + w, y + h);
                        grad.addColorStop(0, el.fill);
                        grad.addColorStop(1, el.fill2);
                        ctx.fillStyle = grad;
                    } else {
                        ctx.fillStyle = el.fill;
                    }
                    ctx.fill();
                }
                if (el.stroke && Number(el.strokeWidth) > 0) {
                    ctx.strokeStyle = el.stroke;
                    ctx.lineWidth = mmToPx(el.strokeWidth, dpi);
                    ctx.stroke();
                }
            }
            ctx.restore();
            return;
        }

        if (el.type === 'photo' || el.type === 'logo' || el.type === 'image') {
            const shape = el.shape || 'rect';
            const rPx = mmToPx(el.radius || 0, dpi);
            let url = '';
            if (el.type === 'photo') url = (rec && rec._photoUrl) || '';
            else if (el.type === 'logo') url = (schoolMeta && schoolMeta.logoDataUrl) || (rec && rec._logoUrl) || '';
            else url = el.imageUrl || '';

            const img = url ? await loadImage(url) : null;

            ctx.save();
            traceShapeClip(ctx, x, y, w, h, shape, rPx);
            if (el.bgColor) {
                ctx.fillStyle = el.bgColor;
                ctx.fill();
            }
            ctx.save();
            ctx.clip();
            if (img) {
                drawImageWithFit(ctx, img, x, y, w, h, el.fit || (el.type === 'logo' ? 'contain' : 'cover'));
            } else if (el.type === 'photo') {
                // Clean subtle placeholder silhouette
                ctx.fillStyle = '#e2e8f0';
                ctx.fillRect(x, y, w, h);
                ctx.fillStyle = '#94a3b8';
                ctx.beginPath();
                ctx.arc(x + w / 2, y + h * 0.36, Math.min(w, h) * 0.18, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.ellipse(x + w / 2, y + h * 0.88, w * 0.36, h * 0.28, 0, Math.PI, Math.PI * 2);
                ctx.fill();
            } else if (el.type === 'logo') {
                ctx.fillStyle = 'rgba(255,255,255,0.9)';
                ctx.fillRect(x, y, w, h);
                ctx.fillStyle = '#0f766e';
                ctx.font = `700 ${Math.max(8, w * 0.22)}px Inter, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('LOGO', x + w / 2, y + h / 2);
            }
            ctx.restore();

            if (el.borderColor && Number(el.borderWidth) > 0) {
                traceShapeClip(ctx, x, y, w, h, shape, rPx);
                ctx.strokeStyle = el.borderColor;
                ctx.lineWidth = mmToPx(el.borderWidth, dpi);
                ctx.stroke();
            }
            ctx.restore();
            return;
        }

        if (el.type === 'qr') {
            let qrUrl = (rec && rec._qrUrl) || '';
            if (!qrUrl && global.IDCardDataEngine) {
                qrUrl = global.IDCardDataEngine.generateQrDataUrl(rec || {}, schoolMeta || {}, Math.max(160, Math.round(Math.max(w, h))));
            }
            const img = qrUrl ? await loadImage(qrUrl) : null;
            const rPx = mmToPx(el.radius || 0, dpi);
            ctx.save();
            traceShapeClip(ctx, x, y, w, h, rPx > 0 ? 'rounded' : 'rect', rPx);
            ctx.fillStyle = el.bgColor || '#ffffff';
            ctx.fill();
            ctx.save();
            ctx.clip();
            if (img) {
                const pad = Math.min(w, h) * 0.03;
                drawImageWithFit(ctx, img, x + pad, y + pad, w - pad * 2, h - pad * 2, 'contain');
            }
            ctx.restore();
            if (el.borderColor && Number(el.borderWidth) > 0) {
                traceShapeClip(ctx, x, y, w, h, rPx > 0 ? 'rounded' : 'rect', rPx);
                ctx.strokeStyle = el.borderColor;
                ctx.lineWidth = mmToPx(el.borderWidth, dpi);
                ctx.stroke();
            }
            ctx.restore();
            return;
        }

        if (el.type === 'text' || el.type === 'field') {
            const text = resolveElementText(el, rec, schoolMeta);
            if (!text) return;
            return drawTextBox(ctx, el, text, x, y, w, h, dpi);
        }
    }

    async function renderCardToCanvas(tpl, rec, schoolMeta, opts) {
        const options = opts || {};
        const side = options.side === 'back' ? 'back' : 'front';
        const dpi = Number(options.dpi) || 300;
        const wPx = Math.max(10, Math.round(mmToPx(tpl.widthMm, dpi)));
        const hPx = Math.max(10, Math.round(mmToPx(tpl.heightMm, dpi)));

        const canvas = options.targetCanvas || document.createElement('canvas');
        canvas.width = wPx;
        canvas.height = hPx;
        const ctx = canvas.getContext('2d');

        // Background color
        ctx.fillStyle = (side === 'back' ? tpl.backBgColor : tpl.bgColor) || '#ffffff';
        ctx.fillRect(0, 0, wPx, hPx);

        // Background image if uploaded
        const bgImgUrl = side === 'back' ? tpl.backBgImage : tpl.bgImage;
        if (bgImgUrl) {
            const bgImg = await loadImage(bgImgUrl);
            if (bgImg) drawImageWithFit(ctx, bgImg, 0, 0, wPx, hPx, 'cover');
        }

        const elements = side === 'back' ? (tpl.backElements || []) : (tpl.elements || []);
        for (const el of elements) {
            await drawElement(ctx, el, rec, schoolMeta, dpi);
        }
        return canvas;
    }

    /* A4 Sheet Layout Calculator */
    function computeA4Layout(cardW, cardH, a4Cfg) {
        const cfg = Object.assign({
            pageOrientation: 'portrait', // portrait (210x297) | landscape (297x210)
            marginX: 6,
            marginY: 8,
            gapX: 3.5,
            gapY: 3.5,
            autoCenter: true,
            rotateCards: false,
            cols: 0, // 0 = auto max
            rows: 0  // 0 = auto max
        }, a4Cfg || {});

        const pageW = cfg.pageOrientation === 'landscape' ? 297 : 210;
        const pageH = cfg.pageOrientation === 'landscape' ? 210 : 297;

        const slotW = cfg.rotateCards ? cardH : cardW;
        const slotH = cfg.rotateCards ? cardW : cardH;

        const availW = Math.max(10, pageW - cfg.marginX * 2);
        const availH = Math.max(10, pageH - cfg.marginY * 2);

        const maxCols = Math.max(1, Math.floor((availW + cfg.gapX) / (slotW + cfg.gapX)));
        const maxRows = Math.max(1, Math.floor((availH + cfg.gapY) / (slotH + cfg.gapY)));

        const cols = cfg.cols > 0 ? Math.min(cfg.cols, maxCols) : maxCols;
        const rows = cfg.rows > 0 ? Math.min(cfg.rows, maxRows) : maxRows;

        const gridW = cols * slotW + (cols - 1) * cfg.gapX;
        const gridH = rows * slotH + (rows - 1) * cfg.gapY;

        const startX = cfg.autoCenter ? (pageW - gridW) / 2 : cfg.marginX;
        const startY = cfg.autoCenter ? (pageH - gridH) / 2 : cfg.marginY;

        const slots = [];
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                slots.push({
                    row: r,
                    col: c,
                    x: startX + c * (slotW + cfg.gapX),
                    y: startY + r * (slotH + cfg.gapY),
                    w: slotW,
                    h: slotH
                });
            }
        }

        return {
            pageW,
            pageH,
            slotW,
            slotH,
            cols,
            rows,
            maxCols,
            maxRows,
            perPage: cols * rows,
            startX,
            startY,
            gridW,
            gridH,
            slots
        };
    }

    function drawCropMarks(ctx, x, y, w, h, dpi, lenMm) {
        const len = mmToPx(lenMm || 2.5, dpi);
        const gap = mmToPx(0.8, dpi);
        ctx.save();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = Math.max(1, mmToPx(0.18, dpi));
        ctx.beginPath();
        // Top-left
        ctx.moveTo(x - gap - len, y); ctx.lineTo(x - gap, y);
        ctx.moveTo(x, y - gap - len); ctx.lineTo(x, y - gap);
        // Top-right
        ctx.moveTo(x + w + gap, y); ctx.lineTo(x + w + gap + len, y);
        ctx.moveTo(x + w, y - gap - len); ctx.lineTo(x + w, y - gap);
        // Bottom-left
        ctx.moveTo(x - gap - len, y + h); ctx.lineTo(x - gap, y + h);
        ctx.moveTo(x, y + h + gap); ctx.lineTo(x, y + h + gap + len);
        // Bottom-right
        ctx.moveTo(x + w + gap, y + h); ctx.lineTo(x + w + gap + len, y + h);
        ctx.moveTo(x + w, y + h + gap); ctx.lineTo(x + w, y + h + gap + len);
        ctx.stroke();
        ctx.restore();
    }

    async function renderA4SheetToCanvas(tpl, recordsSlice, schoolMeta, a4Cfg, opts) {
        const options = opts || {};
        const side = options.side === 'back' ? 'back' : 'front';
        const dpi = Number(options.dpi) || 300;
        const mirrorForDuplex = side === 'back' && Boolean(a4Cfg && a4Cfg.mirrorBack !== false);
        const layout = computeA4Layout(tpl.widthMm, tpl.heightMm, a4Cfg);

        const pageWPx = Math.round(mmToPx(layout.pageW, dpi));
        const pageHPx = Math.round(mmToPx(layout.pageH, dpi));

        const canvas = options.targetCanvas || document.createElement('canvas');
        canvas.width = pageWPx;
        canvas.height = pageHPx;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageWPx, pageHPx);

        const showBorder = !(a4Cfg && a4Cfg.cutBorder === false);
        const showMarks = !(a4Cfg && a4Cfg.cropMarks === false);

        for (let i = 0; i < Math.min(recordsSlice.length, layout.slots.length); i++) {
            const rec = recordsSlice[i];
            const slotIdx = mirrorForDuplex
                ? (Math.floor(i / layout.cols) * layout.cols + (layout.cols - 1 - (i % layout.cols)))
                : i;
            const slot = layout.slots[slotIdx];
            const cardCanvas = await renderCardToCanvas(tpl, rec, schoolMeta, { dpi, side });

            const sx = mmToPx(slot.x, dpi);
            const sy = mmToPx(slot.y, dpi);
            const sw = mmToPx(slot.w, dpi);
            const sh = mmToPx(slot.h, dpi);

            if (a4Cfg && a4Cfg.rotateCards) {
                ctx.save();
                ctx.translate(sx + sw / 2, sy + sh / 2);
                ctx.rotate(Math.PI / 2);
                ctx.drawImage(cardCanvas, -sh / 2, -sw / 2, sh, sw);
                ctx.restore();
            } else {
                ctx.drawImage(cardCanvas, sx, sy, sw, sh);
            }

            if (showBorder) {
                ctx.save();
                ctx.strokeStyle = '#cbd5e1';
                ctx.lineWidth = Math.max(1, mmToPx(0.15, dpi));
                ctx.strokeRect(sx, sy, sw, sh);
                ctx.restore();
            }

            if (showMarks) {
                drawCropMarks(ctx, sx, sy, sw, sh, dpi, 2.2);
            }
        }

        // Optional print sheet footer info
        if (options.sheetLabel) {
            ctx.save();
            ctx.fillStyle = '#64748b';
            ctx.font = `500 ${Math.round(ptToPx(6.5, dpi))}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText(options.sheetLabel, pageWPx / 2, pageHPx - mmToPx(2.2, dpi));
            ctx.restore();
        }

        return { canvas, layout };
    }

    function hexToRgbObj(hex) {
        const clean = String(hex || '#000000').replace('#', '');
        const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0');
        return {
            r: parseInt(full.slice(0, 2), 16) || 0,
            g: parseInt(full.slice(2, 4), 16) || 0,
            b: parseInt(full.slice(4, 6), 16) || 0
        };
    }

    function psdResolutionInfo(dpi) {
        return {
            horizontalResolution: dpi,
            horizontalResolutionUnit: 'PPI',
            widthUnit: 'CM',
            verticalResolution: dpi,
            verticalResolutionUnit: 'PPI',
            heightUnit: 'CM'
        };
    }

    function mapPsdFontName(family, weight, italic) {
        const f = String(family || 'Arial').replace(/\s+/g, '');
        const bold = Number(weight) >= 600 || weight === 'bold';
        if (bold && italic) return `${f}-BoldItalic`;
        if (bold) return `${f}-Bold`;
        if (italic) return `${f}-Italic`;
        return `${f}-Regular`;
    }

    function buildCardLayerChildren(tpl, rec, schoolMeta, dpi, side, offsetX, offsetY) {
        return (async () => {
            const wPx = Math.max(10, Math.round(mmToPx(tpl.widthMm, dpi)));
            const hPx = Math.max(10, Math.round(mmToPx(tpl.heightMm, dpi)));
            const ox = Math.round(offsetX || 0);
            const oy = Math.round(offsetY || 0);

            const layers = [];

            // 1. Card background color layer
            const bgCanvas = document.createElement('canvas');
            bgCanvas.width = wPx;
            bgCanvas.height = hPx;
            const bgCtx = bgCanvas.getContext('2d');
            bgCtx.fillStyle = (side === 'back' ? tpl.backBgColor : tpl.bgColor) || '#ffffff';
            bgCtx.fillRect(0, 0, wPx, hPx);
            layers.push({
                name: 'Background',
                left: ox,
                top: oy,
                canvas: bgCanvas
            });

            // 2. Uploaded background template image layer
            const bgImgUrl = side === 'back' ? tpl.backBgImage : tpl.bgImage;
            if (bgImgUrl) {
                const bgImg = await loadImage(bgImgUrl);
                if (bgImg) {
                    const imgC = document.createElement('canvas');
                    imgC.width = wPx;
                    imgC.height = hPx;
                    drawImageWithFit(imgC.getContext('2d'), bgImg, 0, 0, wPx, hPx, 'cover');
                    layers.push({
                        name: 'Template_Artwork',
                        left: ox,
                        top: oy,
                        canvas: imgC
                    });
                }
            }

            // 3. Individual element layers (shapes, logo, photo, QR, EDITABLE text layers!)
            const elements = side === 'back' ? (tpl.backElements || []) : (tpl.elements || []);
            for (const el of elements) {
                if (!el || el.visible === false) continue;
                const bleed = Math.max(4, Math.round(mmToPx(1.5, dpi)));
                const rawLeft = Math.floor(mmToPx(el.x, dpi)) - bleed;
                const rawTop = Math.floor(mmToPx(el.y, dpi)) - bleed;
                const rawW = Math.max(4, Math.ceil(mmToPx(el.w, dpi)) + bleed * 2);
                const rawH = Math.max(4, Math.ceil(mmToPx(el.h, dpi)) + bleed * 2);

                const layerCanvas = document.createElement('canvas');
                layerCanvas.width = rawW;
                layerCanvas.height = rawH;
                const lCtx = layerCanvas.getContext('2d');

                const renderInfo = await drawElement(lCtx, el, rec, schoolMeta, dpi, {
                    offsetX: rawLeft,
                    offsetY: rawTop
                });

                const layerObj = {
                    name: String(el.label || el.id || el.type).slice(0, 60),
                    left: ox + rawLeft,
                    top: oy + rawTop,
                    canvas: layerCanvas
                };

                // Attach real editable Photoshop text metadata so text can be edited in Photoshop/Photopea!
                if (el.type === 'text' || el.type === 'field') {
                    const text = resolveElementText(el, rec, schoolMeta);
                    if (!text) continue; // skip empty optional fields
                    const usedFontPx = (renderInfo && renderInfo.usedFontPx) ? renderInfo.usedFontPx : ptToPx(el.fontSize || 8, dpi);
                    const boxX = ox + mmToPx(el.x, dpi);
                    const boxY = oy + mmToPx(el.y, dpi);
                    const boxW = mmToPx(el.w, dpi);
                    const boxH = mmToPx(el.h, dpi);
                    const just = el.align === 'center' ? 'center' : (el.align === 'right' ? 'right' : 'left');
                    const tx = just === 'center' ? boxX + boxW / 2 : (just === 'right' ? boxX + boxW : boxX);
                    const ty = boxY + usedFontPx * 0.92 + Math.max(0, (boxH - usedFontPx * 1.2) / 2);
                    const rgb = hexToRgbObj(el.color || '#0f172a');

                    layerObj.text = {
                        text: text.replace(/\n/g, '\r'),
                        transform: [1, 0, 0, 1, tx, ty],
                        style: {
                            font: { name: mapPsdFontName(el.fontFamily, el.fontWeight, el.italic) },
                            fontSize: Math.max(1, Math.round(usedFontPx * 10) / 10),
                            fillColor: rgb
                        },
                        paragraphStyle: {
                            justification: just
                        }
                    };
                }

                layers.push(layerObj);
            }

            return layers;
        })();
    }

    async function buildSingleCardPsdTree(tpl, rec, schoolMeta, opts) {
        const options = opts || {};
        const side = options.side === 'back' ? 'back' : 'front';
        const dpi = Number(options.dpi) || 300;
        const wPx = Math.max(10, Math.round(mmToPx(tpl.widthMm, dpi)));
        const hPx = Math.max(10, Math.round(mmToPx(tpl.heightMm, dpi)));

        const composite = await renderCardToCanvas(tpl, rec, schoolMeta, { dpi, side });
        const children = await buildCardLayerChildren(tpl, rec, schoolMeta, dpi, side, 0, 0);

        return {
            width: wPx,
            height: hPx,
            canvas: composite,
            children,
            imageResources: {
                resolutionInfo: psdResolutionInfo(dpi)
            }
        };
    }

    async function buildA4SheetPsdTree(tpl, recordsSlice, schoolMeta, a4Cfg, opts) {
        const options = opts || {};
        const side = options.side === 'back' ? 'back' : 'front';
        const dpi = Number(options.dpi) || 300;
        const mirrorForDuplex = side === 'back' && Boolean(a4Cfg && a4Cfg.mirrorBack !== false);
        const layout = computeA4Layout(tpl.widthMm, tpl.heightMm, a4Cfg);

        const pageWPx = Math.round(mmToPx(layout.pageW, dpi));
        const pageHPx = Math.round(mmToPx(layout.pageH, dpi));

        // Build flat composite preview canvas for PSD thumbnail/viewer compatibility
        const { canvas: composite } = await renderA4SheetToCanvas(tpl, recordsSlice, schoolMeta, a4Cfg, { dpi, side });

        const children = [];

        // White paper base layer
        const paper = document.createElement('canvas');
        paper.width = pageWPx;
        paper.height = pageHPx;
        const pCtx = paper.getContext('2d');
        pCtx.fillStyle = '#ffffff';
        pCtx.fillRect(0, 0, pageWPx, pageHPx);
        children.push({
            name: 'A4_Paper_White',
            left: 0,
            top: 0,
            canvas: paper
        });

        // Each card as its own Photoshop Group Folder!
        const sanitize = (s) => String(s || 'Card').replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 28);
        for (let i = 0; i < Math.min(recordsSlice.length, layout.slots.length); i++) {
            const rec = recordsSlice[i];
            const slotIdx = mirrorForDuplex
                ? (Math.floor(i / layout.cols) * layout.cols + (layout.cols - 1 - (i % layout.cols)))
                : i;
            const slot = layout.slots[slotIdx];
            const sx = Math.round(mmToPx(slot.x, dpi));
            const sy = Math.round(mmToPx(slot.y, dpi));

            const groupName = `Card_${String(i + 1).padStart(2, '0')}_${sanitize(rec['Sn'] || '')}_${sanitize(rec['Student Name'] || '')}`;
            const cardLayers = await buildCardLayerChildren(tpl, rec, schoolMeta, dpi, side, sx, sy);

            if (a4Cfg && a4Cfg.rotateCards) {
                // If rotated 90° on A4, keep crisp rotated smart raster layer per card
                const cardC = await renderCardToCanvas(tpl, rec, schoolMeta, { dpi, side });
                const rotC = document.createElement('canvas');
                rotC.width = Math.round(mmToPx(slot.w, dpi));
                rotC.height = Math.round(mmToPx(slot.h, dpi));
                const rCtx = rotC.getContext('2d');
                rCtx.translate(rotC.width / 2, rotC.height / 2);
                rCtx.rotate(Math.PI / 2);
                rCtx.drawImage(cardC, -cardC.width / 2, -cardC.height / 2);
                children.push({
                    name: groupName,
                    left: sx,
                    top: sy,
                    canvas: rotC
                });
            } else {
                children.push({
                    name: groupName,
                    opened: false,
                    children: cardLayers
                });
            }
        }

        // Crop marks & hairline borders layer on top
        if (!(a4Cfg && a4Cfg.cropMarks === false && a4Cfg.cutBorder === false)) {
            const marksC = document.createElement('canvas');
            marksC.width = pageWPx;
            marksC.height = pageHPx;
            const mCtx = marksC.getContext('2d');
            for (let i = 0; i < Math.min(recordsSlice.length, layout.slots.length); i++) {
                const slotIdx = mirrorForDuplex
                    ? (Math.floor(i / layout.cols) * layout.cols + (layout.cols - 1 - (i % layout.cols)))
                    : i;
                const slot = layout.slots[slotIdx];
                const sx = mmToPx(slot.x, dpi);
                const sy = mmToPx(slot.y, dpi);
                const sw = mmToPx(slot.w, dpi);
                const sh = mmToPx(slot.h, dpi);
                if (!(a4Cfg && a4Cfg.cutBorder === false)) {
                    mCtx.strokeStyle = '#cbd5e1';
                    mCtx.lineWidth = Math.max(1, mmToPx(0.15, dpi));
                    mCtx.strokeRect(sx, sy, sw, sh);
                }
                if (!(a4Cfg && a4Cfg.cropMarks === false)) {
                    drawCropMarks(mCtx, sx, sy, sw, sh, dpi, 2.2);
                }
            }
            children.push({
                name: 'Cut_Marks_&_Borders',
                left: 0,
                top: 0,
                canvas: marksC
            });
        }

        return {
            width: pageWPx,
            height: pageHPx,
            canvas: composite,
            children,
            imageResources: {
                resolutionInfo: psdResolutionInfo(dpi)
            }
        };
    }

    global.IDCardRenderer = {
        MM_PER_INCH,
        mmToPx,
        ptToPx,
        loadImage,
        resolveElementText,
        renderCardToCanvas,
        computeA4Layout,
        renderA4SheetToCanvas,
        buildSingleCardPsdTree,
        buildA4SheetPsdTree
    };
})(window);
