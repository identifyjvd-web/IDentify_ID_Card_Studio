/* IDentify° ID Card Studio — Built-in Print-Ready Templates (Exact CR80 mm Coordinates) */
(function (global) {
    'use strict';

    const uid = (p) => `${p}_${Math.random().toString(36).slice(2, 7)}`;

    function baseText(id, label, x, y, w, h, text, opts) {
        return Object.assign({
            id,
            type: 'text',
            label,
            x, y, w, h,
            text,
            fontSize: 8,
            fontFamily: 'Poppins',
            fontWeight: '600',
            italic: false,
            color: '#0f172a',
            align: 'center',
            valign: 'middle',
            uppercase: false,
            lineHeight: 1.18,
            letterSpacing: 0,
            autoFit: true,
            visible: true,
            locked: false
        }, opts || {});
    }

    function baseField(id, label, fieldKey, x, y, w, h, opts) {
        return Object.assign({
            id,
            type: 'field',
            label,
            fieldKey,
            prefix: '',
            suffix: '',
            fallback: '',
            x, y, w, h,
            fontSize: 7.2,
            fontFamily: 'Inter',
            fontWeight: '600',
            italic: false,
            color: '#0f172a',
            align: 'left',
            valign: 'middle',
            uppercase: false,
            lineHeight: 1.18,
            letterSpacing: 0,
            autoFit: true,
            visible: true,
            locked: false
        }, opts || {});
    }

    function baseShape(id, label, shapeType, x, y, w, h, opts) {
        return Object.assign({
            id,
            type: 'shape',
            label,
            shapeType,
            x, y, w, h,
            fill: '#0f766e',
            fill2: '',
            stroke: '',
            strokeWidth: 0,
            radius: 0,
            opacity: 1,
            visible: true,
            locked: false
        }, opts || {});
    }

    function basePhoto(x, y, w, h, opts) {
        return Object.assign({
            id: 'student_photo',
            type: 'photo',
            label: 'Student Photo',
            x, y, w, h,
            shape: 'rounded',
            radius: 2.2,
            fit: 'cover',
            borderWidth: 0.7,
            borderColor: '#0f766e',
            bgColor: '#f1f5f9',
            visible: true,
            locked: false
        }, opts || {});
    }

    function baseLogo(x, y, w, h, opts) {
        return Object.assign({
            id: 'school_logo',
            type: 'logo',
            label: 'School Logo',
            x, y, w, h,
            shape: 'circle',
            radius: 2,
            fit: 'contain',
            borderWidth: 0,
            borderColor: '#ffffff',
            bgColor: '',
            visible: true,
            locked: false
        }, opts || {});
    }

    function baseQr(x, y, w, h, opts) {
        return Object.assign({
            id: 'student_qr',
            type: 'qr',
            label: 'QR Code',
            x, y, w, h,
            bgColor: '#ffffff',
            borderWidth: 0.25,
            borderColor: '#cbd5e1',
            radius: 1,
            visible: true,
            locked: false
        }, opts || {});
    }

    function getDefaultBackElements(widthMm, heightMm, primary, accent) {
        const isLandscape = widthMm > heightMm;
        if (isLandscape) {
            return [
                baseShape('back_bar', 'Top Header Band', 'rect', 0, 0, widthMm, 9, { fill: primary }),
                baseShape('back_accent', 'Accent Line', 'rect', 0, 9, widthMm, 1.2, { fill: accent }),
                baseText('back_title', 'Back Title', 4, 1.5, widthMm - 8, 6, 'TERMS & INSTRUCTIONS', { color: '#ffffff', fontSize: 8.5, fontWeight: '700', letterSpacing: 0.6 }),
                baseText('back_rules', 'Rules Text', 5, 13, widthMm - 10, 21,
                    '1. This card is non-transferable and remains the property of the institution.\n2. Student must wear this ID card inside the campus.\n3. In case of loss, please report immediately to the school office.',
                    { fontFamily: 'Inter', fontSize: 6, fontWeight: '500', color: '#334155', align: 'left', valign: 'top', lineHeight: 1.45, autoFit: false }
                ),
                baseField('back_addr', 'School Address', 'Address', 5, 36, widthMm - 28, 6, { prefix: 'Address: ', fontSize: 5.8, fontWeight: '600', color: '#0f172a', valign: 'top', autoFit: true }),
                baseField('back_mob', 'Emergency Contact', 'Mobile', 5, 42.5, widthMm - 28, 4.5, { prefix: 'Emergency: ', fontSize: 6.2, fontWeight: '700', color: primary }),
                baseQr(widthMm - 19, 34.5, 14, 14, { borderColor: '#cbd5e1' }),
                baseShape('back_foot', 'Footer Band', 'rect', 0, heightMm - 5.5, widthMm, 5.5, { fill: primary }),
                baseText('back_session', 'Session Text', 4, heightMm - 5, widthMm - 8, 4.5, 'IF FOUND, PLEASE RETURN TO THE SCHOOL OFFICE', { color: '#ffffff', fontSize: 5.2, fontWeight: '600', letterSpacing: 0.35 })
            ];
        }
        return [
            baseShape('back_bar', 'Top Header Band', 'rect', 0, 0, widthMm, 12, { fill: primary }),
            baseShape('back_accent', 'Accent Line', 'rect', 0, 12, widthMm, 1.5, { fill: accent }),
            baseText('back_title', 'Back Title', 4, 2.5, widthMm - 8, 7, 'INSTRUCTIONS', { color: '#ffffff', fontSize: 9.5, fontWeight: '700', letterSpacing: 0.6 }),
            baseText('back_rules', 'Rules Text', 5, 17, widthMm - 10, 27,
                '• This identity card is mandatory on campus and school transport.\n• Card is strictly non-transferable.\n• Report lost card immediately to the administration office.\n• If found, please return to the school address given below.',
                { fontFamily: 'Inter', fontSize: 6.2, fontWeight: '500', color: '#334155', align: 'left', valign: 'top', lineHeight: 1.45, autoFit: false }
            ),
            baseQr((widthMm - 18) / 2, 46, 18, 18),
            baseField('back_addr', 'Address', 'Address', 5, 66.5, widthMm - 10, 6.5, { prefix: 'Home: ', fontSize: 5.8, fontWeight: '600', color: '#1e293b', align: 'center', lineHeight: 1.25 }),
            baseField('back_mob', 'Emergency', 'Mobile', 5, 73.5, widthMm - 10, 4.5, { prefix: 'Emergency: +91 ', fontSize: 6.5, fontWeight: '700', color: primary, align: 'center' }),
            baseShape('back_foot', 'Footer Band', 'rect', 0, heightMm - 6.5, widthMm, 6.5, { fill: primary }),
            baseText('back_session', 'Footer Info', 4, heightMm - 6, widthMm - 8, 5.5, 'VALID FOR SESSION 2026-27', { color: '#ffffff', fontSize: 5.8, fontWeight: '700', letterSpacing: 0.4 })
        ];
    }

    const BUILTIN_TEMPLATES = [
        /* 1. Classic Emerald (Portrait 54×86 mm) */
        {
            id: 'emerald-portrait',
            name: 'Classic Emerald',
            description: 'IDentify° सिग्नेचर एमराल्ड स्कूल कार्ड',
            orientation: 'portrait',
            widthMm: 54,
            heightMm: 86,
            bgColor: '#ffffff',
            bgImage: '',
            backBgColor: '#f8fafc',
            backBgImage: '',
            primaryColor: '#047857',
            accentColor: '#f59e0b',
            elements: [
                baseShape('hdr_bg', 'Header Background', 'rect', 0, 0, 54, 21.5, { fill: '#047857', fill2: '#0f766e' }),
                baseShape('hdr_accent', 'Gold Divider', 'rect', 0, 21.5, 54, 1.4, { fill: '#f59e0b' }),
                baseShape('hdr_badge', 'Card Type Pill', 'rounded', 14.5, 19.6, 25, 4.8, { fill: '#064e3b', radius: 2.4, stroke: '#fbbf24', strokeWidth: 0.35 }),
                baseText('card_badge_txt', 'Card Type Text', 14.5, 19.6, 25, 4.8, 'STUDENT ID CARD', { color: '#fef3c7', fontSize: 5.2, fontWeight: '700', letterSpacing: 0.3 }),
                baseLogo(3.2, 2.8, 10.5, 10.5, { bgColor: '#ffffff', borderWidth: 0.35, borderColor: '#d1fae5' }),
                baseText('school_title', 'School Name', 14.5, 2.6, 36.5, 8.2, '{{SCHOOL_NAME}}', { color: '#ffffff', fontSize: 8.8, fontWeight: '800', align: 'center', uppercase: true, lineHeight: 1.1 }),
                baseText('school_sub', 'School Tagline', 14.5, 10.6, 36.5, 5.4, 'Civil Lines, Jaipur • Session 2026-27', { color: '#d1fae5', fontSize: 4.8, fontWeight: '500', align: 'center', lineHeight: 1.15 }),
                baseShape('photo_bg_ring', 'Photo Soft Backing', 'rounded', 14.8, 26.2, 24.4, 29.4, { fill: '#ecfdf5', radius: 2.8 }),
                basePhoto(16, 27.3, 22, 27.2, { shape: 'rounded', radius: 2.2, borderWidth: 0.75, borderColor: '#047857' }),
                baseField('f_name', 'Student Name', 'Student Name', 3, 55.6, 48, 5.4, { fontFamily: 'Poppins', fontSize: 9.2, fontWeight: '800', color: '#064e3b', align: 'center', uppercase: true }),
                baseField('f_class', 'Class & Section', 'Class', 9, 60.8, 36, 4.1, { prefix: 'CLASS: ', fontSize: 6.4, fontWeight: '700', color: '#047857', align: 'center' }),
                baseShape('info_divider', 'Thin Divider', 'line', 5, 65.2, 44, 0.3, { fill: '#e2e8f0' }),
                baseField('f_father', 'Father Name', 'Father Name', 4.5, 66.0, 32, 3.8, { prefix: 'Father: ', fontSize: 5.9, fontWeight: '600', color: '#1e293b' }),
                baseField('f_dob', 'DOB', 'DOB', 4.5, 69.7, 32, 3.5, { prefix: 'DOB: ', fontSize: 5.8, fontWeight: '600', color: '#334155' }),
                baseField('f_mob', 'Mobile', 'Mobile', 4.5, 73.1, 32, 3.5, { prefix: 'Mob: ', fontSize: 5.8, fontWeight: '700', color: '#0f172a' }),
                baseField('f_roll', 'Roll / ID No', 'Id No', 4.5, 76.5, 32, 3.4, { prefix: 'ID: ', fontSize: 5.5, fontWeight: '600', color: '#475569' }),
                baseQr(37.8, 66.6, 12.2, 12.2, { borderColor: '#cbd5e1', radius: 0.9 }),
                baseShape('foot_bg', 'Footer Bar', 'rect', 0, 81.2, 54, 4.8, { fill: '#047857' }),
                baseField('f_blood', 'Blood Group', 'Blood Group', 3.5, 81.4, 22, 4.2, { prefix: 'Blood: ', color: '#fef3c7', fontSize: 5.4, fontWeight: '700' }),
                baseText('sig_txt', 'Principal Label', 27, 81.4, 23.5, 4.2, 'Principal Sign.', { color: '#ffffff', fontSize: 5.3, fontWeight: '600', align: 'right' })
            ],
            backElements: getDefaultBackElements(54, 86, '#047857', '#f59e0b')
        },

        /* 2. Royal Navy Crest (Portrait 54×86 mm) */
        {
            id: 'navy-portrait',
            name: 'Royal Navy Crest',
            description: 'फ़ॉर्मल नेवी ब्लू और गोल्ड स्ट्राइप डिज़ाइन',
            orientation: 'portrait',
            widthMm: 54,
            heightMm: 86,
            bgColor: '#ffffff',
            bgImage: '',
            backBgColor: '#f8fafc',
            backBgImage: '',
            primaryColor: '#1e3a8a',
            accentColor: '#d97706',
            elements: [
                baseShape('hdr_bg', 'Header Band', 'rect', 0, 0, 54, 23, { fill: '#1e3a8a', fill2: '#0f172a' }),
                baseShape('hdr_gold', 'Gold Ribbon', 'rect', 0, 23, 54, 1.5, { fill: '#d97706' }),
                baseLogo(21.5, 2.2, 11, 11, { bgColor: '#ffffff', borderWidth: 0.4, borderColor: '#f59e0b' }),
                baseText('school_title', 'School Name', 3, 13.6, 48, 5.2, '{{SCHOOL_NAME}}', { color: '#ffffff', fontSize: 7.8, fontWeight: '800', uppercase: true }),
                baseText('school_sub', 'Tagline', 3, 18.4, 48, 3.6, 'EST. 1998 • ACADEMIC SESSION 2026-27', { color: '#fde68a', fontSize: 4.3, fontWeight: '600', letterSpacing: 0.35 }),
                basePhoto(16.5, 27.5, 21, 26, { shape: 'circle', borderWidth: 0.9, borderColor: '#1e3a8a' }),
                baseShape('badge_bg', 'ID Pill', 'rounded', 17, 52.0, 20, 4.2, { fill: '#d97706', radius: 2.1 }),
                baseField('f_sn', 'Serial / ID', 'Id No', 17, 52.0, 20, 4.2, { color: '#ffffff', fontSize: 5.0, fontWeight: '800', align: 'center' }),
                baseField('f_name', 'Student Name', 'Student Name', 3, 57.2, 48, 5.2, { fontFamily: 'Poppins', fontSize: 9.0, fontWeight: '800', color: '#0f172a', align: 'center', uppercase: true }),
                baseField('f_class', 'Class', 'Class', 4, 62.2, 46, 3.6, { prefix: 'Class: ', fontSize: 6.2, fontWeight: '700', color: '#1e3a8a', align: 'center' }),
                baseField('f_father', 'Father Name', 'Father Name', 4.5, 66.8, 33, 3.6, { prefix: 'S/o / D/o: ', fontSize: 5.8, fontWeight: '600', color: '#334155' }),
                baseField('f_dob', 'DOB', 'DOB', 4.5, 70.4, 33, 3.4, { prefix: 'DOB: ', fontSize: 5.8, fontWeight: '600', color: '#334155' }),
                baseField('f_mob', 'Mobile', 'Mobile', 4.5, 74.0, 33, 3.4, { prefix: 'Phone: ', fontSize: 5.8, fontWeight: '700', color: '#0f172a' }),
                baseQr(38.2, 66.6, 11.8, 11.8),
                baseShape('foot_line', 'Footer Accent', 'rect', 0, 80.2, 54, 1.0, { fill: '#d97706' }),
                baseShape('foot_bg', 'Footer Band', 'rect', 0, 81.2, 54, 4.8, { fill: '#1e3a8a' }),
                baseText('foot_txt', 'Footer Text', 3, 81.5, 48, 4.2, 'IDENTITY CARD • VALID 2026-27', { color: '#ffffff', fontSize: 5.2, fontWeight: '700', letterSpacing: 0.45 })
            ],
            backElements: getDefaultBackElements(54, 86, '#1e3a8a', '#d97706')
        },

        /* 3. Modern Crimson Ribbon (Portrait 54×86 mm) */
        {
            id: 'crimson-portrait',
            name: 'Modern Crimson',
            description: 'डायनेमिक क्रिमसन रेड और साफ़ टाइपोग्राफी',
            orientation: 'portrait',
            widthMm: 54,
            heightMm: 86,
            bgColor: '#ffffff',
            bgImage: '',
            backBgColor: '#fffbfb',
            backBgImage: '',
            primaryColor: '#be123c',
            accentColor: '#1e293b',
            elements: [
                baseShape('side_strip', 'Left Accent Strip', 'rect', 0, 0, 3.2, 86, { fill: '#be123c' }),
                baseShape('hdr_bg', 'Header Dark Block', 'rect', 3.2, 0, 50.8, 19.5, { fill: '#1e293b' }),
                baseShape('hdr_slant', 'Crimson Highlight', 'rect', 3.2, 19.5, 50.8, 2.0, { fill: '#be123c' }),
                baseLogo(6, 3.2, 11.5, 11.5, { bgColor: '#ffffff', borderWidth: 0.35, borderColor: '#fecdd3' }),
                baseText('school_title', 'School Name', 18.5, 3.4, 33, 8.2, '{{SCHOOL_NAME}}', { color: '#ffffff', fontSize: 8.2, fontWeight: '800', align: 'left', uppercase: true, lineHeight: 1.08 }),
                baseText('school_sub', 'Subtitle', 18.5, 12.2, 33, 4.2, 'STUDENT IDENTITY • 2026-27', { color: '#fda4af', fontSize: 4.5, fontWeight: '700', align: 'left', letterSpacing: 0.3 }),
                basePhoto(17, 25.5, 22, 27, { shape: 'rounded', radius: 3, borderWidth: 0.85, borderColor: '#be123c' }),
                baseField('f_name', 'Student Name', 'Student Name', 5, 54.0, 46, 5.2, { fontFamily: 'Poppins', fontSize: 9.0, fontWeight: '800', color: '#1e293b', align: 'center', uppercase: true }),
                baseShape('name_bar', 'Name Underline', 'rect', 18, 59.6, 20, 0.9, { fill: '#be123c', radius: 0.4 }),
                baseField('f_class', 'Class', 'Class', 6, 61.2, 44, 3.8, { prefix: 'Class ', fontSize: 6.4, fontWeight: '700', color: '#be123c', align: 'center' }),
                baseField('f_father', 'Father Name', 'Father Name', 6.5, 65.8, 30, 3.6, { prefix: 'Father: ', fontSize: 5.8, fontWeight: '600', color: '#334155' }),
                baseField('f_dob', 'DOB', 'DOB', 6.5, 69.5, 30, 3.4, { prefix: 'DOB: ', fontSize: 5.8, fontWeight: '600', color: '#334155' }),
                baseField('f_mob', 'Mobile', 'Mobile', 6.5, 73.1, 30, 3.4, { prefix: 'Mob: ', fontSize: 5.8, fontWeight: '700', color: '#0f172a' }),
                baseField('f_blood', 'Blood Group', 'Blood Group', 6.5, 76.7, 30, 3.2, { prefix: 'Blood: ', fontSize: 5.6, fontWeight: '700', color: '#be123c' }),
                baseQr(38.0, 66.2, 12.6, 12.6),
                baseShape('foot_bg', 'Footer Bar', 'rect', 3.2, 81.5, 50.8, 4.5, { fill: '#be123c' }),
                baseText('foot_txt', 'Principal Label', 6, 81.7, 45, 4.0, 'Authorized Signatory', { color: '#ffffff', fontSize: 5.2, fontWeight: '600', align: 'right' })
            ],
            backElements: getDefaultBackElements(54, 86, '#be123c', '#1e293b')
        },

        /* 4. Minimal Slate Studio (Portrait 54×86 mm) */
        {
            id: 'slate-minimal',
            name: 'Minimal Slate',
            description: 'क्लीन मॉडर्न व्हाइट और स्लेट एडिटोरियल कार्ड',
            orientation: 'portrait',
            widthMm: 54,
            heightMm: 86,
            bgColor: '#f8fafc',
            bgImage: '',
            backBgColor: '#ffffff',
            backBgImage: '',
            primaryColor: '#0f172a',
            accentColor: '#10b981',
            elements: [
                baseShape('outer_frame', 'Card Inner Border', 'rounded', 2.2, 2.2, 49.6, 81.6, { fill: '#ffffff', stroke: '#cbd5e1', strokeWidth: 0.3, radius: 2.2 }),
                baseShape('top_dot', 'Emerald Top Bar', 'rect', 2.2, 2.2, 49.6, 2.0, { fill: '#10b981' }),
                baseLogo(5.5, 6.2, 9.5, 9.5, { bgColor: '#ffffff' }),
                baseText('school_title', 'School Name', 16, 6.0, 33, 6.5, '{{SCHOOL_NAME}}', { color: '#0f172a', fontSize: 7.8, fontWeight: '800', align: 'left', lineHeight: 1.08 }),
                baseText('school_sub', 'Tagline', 16, 12.2, 33, 3.8, 'STUDENT PASS • 2026-27', { color: '#10b981', fontSize: 4.8, fontWeight: '700', align: 'left', letterSpacing: 0.4 }),
                baseShape('div1', 'Header Line', 'line', 5.5, 17.5, 43, 0.3, { fill: '#e2e8f0' }),
                basePhoto(15.5, 21.0, 23, 28, { shape: 'rounded', radius: 2.5, borderWidth: 0.5, borderColor: '#0f172a' }),
                baseField('f_name', 'Student Name', 'Student Name', 4.5, 51.0, 45, 5.2, { fontFamily: 'Poppins', fontSize: 9.2, fontWeight: '800', color: '#0f172a', align: 'center' }),
                baseField('f_class', 'Class', 'Class', 8, 56.0, 38, 3.6, { prefix: 'Grade / Class: ', fontSize: 6.0, fontWeight: '600', color: '#10b981', align: 'center' }),
                baseShape('div2', 'Mid Line', 'line', 5.5, 60.8, 43, 0.3, { fill: '#e2e8f0' }),
                baseField('f_father', 'Father Name', 'Father Name', 5.5, 62.6, 43, 3.5, { prefix: 'FATHER  ', fontSize: 5.8, fontWeight: '600', color: '#334155' }),
                baseField('f_dob', 'DOB', 'DOB', 5.5, 66.2, 26, 3.4, { prefix: 'DOB  ', fontSize: 5.8, fontWeight: '600', color: '#334155' }),
                baseField('f_blood', 'Blood Group', 'Blood Group', 5.5, 69.8, 26, 3.4, { prefix: 'BLOOD  ', fontSize: 5.8, fontWeight: '700', color: '#0f172a' }),
                baseField('f_mob', 'Mobile', 'Mobile', 5.5, 73.4, 26, 3.4, { prefix: 'PHONE  ', fontSize: 5.8, fontWeight: '600', color: '#334155' }),
                baseField('f_id', 'ID No', 'Id No', 5.5, 77.2, 28, 3.4, { prefix: 'ID# ', fontSize: 5.6, fontWeight: '700', color: '#0f172a' }),
                baseQr(34.5, 65.5, 14.2, 14.2, { borderColor: '#cbd5e1' })
            ],
            backElements: getDefaultBackElements(54, 86, '#0f172a', '#10b981')
        },

        /* 5. Executive Horizontal (Landscape 86×54 mm) */
        {
            id: 'executive-landscape',
            name: 'Executive Horizontal',
            description: 'लैंडस्केप CR80 कार्ड (लेफ़्ट फोटो + राइट डिटेल्स)',
            orientation: 'landscape',
            widthMm: 86,
            heightMm: 54,
            bgColor: '#ffffff',
            bgImage: '',
            backBgColor: '#f8fafc',
            backBgImage: '',
            primaryColor: '#0f766e',
            accentColor: '#f59e0b',
            elements: [
                baseShape('hdr_bg', 'Header Band', 'rect', 0, 0, 86, 13.5, { fill: '#0f766e', fill2: '#115e59' }),
                baseShape('hdr_accent', 'Gold Strip', 'rect', 0, 13.5, 86, 1.2, { fill: '#f59e0b' }),
                baseLogo(3.5, 1.8, 10, 10, { bgColor: '#ffffff', borderWidth: 0.35, borderColor: '#ccfbf1' }),
                baseText('school_title', 'School Name', 15, 1.8, 52, 6.2, '{{SCHOOL_NAME}}', { color: '#ffffff', fontSize: 9.2, fontWeight: '800', align: 'left', uppercase: true }),
                baseText('school_sub', 'Tagline', 15, 7.6, 52, 4.2, 'Civil Lines, Jaipur • Session 2026-27', { color: '#ccfbf1', fontSize: 5.2, fontWeight: '500', align: 'left' }),
                baseShape('badge', 'Type Badge', 'rounded', 68.5, 4.0, 14, 5.2, { fill: '#f59e0b', radius: 1.5 }),
                baseText('badge_txt', 'Type Label', 68.5, 4.0, 14, 5.2, 'STUDENT', { color: '#0f172a', fontSize: 5.4, fontWeight: '800', letterSpacing: 0.3 }),
                basePhoto(4.2, 17.6, 21.5, 26.8, { shape: 'rounded', radius: 2.0, borderWidth: 0.75, borderColor: '#0f766e' }),
                baseField('f_id', 'ID No', 'Id No', 4.2, 45.2, 21.5, 3.6, { prefix: 'ID: ', fontSize: 5.3, fontWeight: '700', color: '#0f766e', align: 'center' }),
                baseField('f_name', 'Student Name', 'Student Name', 29.0, 16.8, 52, 5.8, { fontFamily: 'Poppins', fontSize: 10.5, fontWeight: '800', color: '#0f172a', align: 'left', uppercase: true }),
                baseField('f_class', 'Class', 'Class', 29.0, 22.4, 34, 3.8, { prefix: 'Class: ', fontSize: 6.5, fontWeight: '700', color: '#0f766e' }),
                baseField('f_father', 'Father Name', 'Father Name', 29.0, 27.0, 38, 3.6, { prefix: 'Father: ', fontSize: 6.1, fontWeight: '600', color: '#334155' }),
                baseField('f_dob', 'DOB', 'DOB', 29.0, 31.0, 38, 3.5, { prefix: 'DOB: ', fontSize: 6.1, fontWeight: '600', color: '#334155' }),
                baseField('f_mob', 'Mobile', 'Mobile', 29.0, 35.0, 38, 3.5, { prefix: 'Mobile: ', fontSize: 6.1, fontWeight: '700', color: '#0f172a' }),
                baseField('f_addr', 'Address', 'Address', 29.0, 39.2, 38, 5.6, { prefix: 'Addr: ', fontSize: 5.4, fontWeight: '500', color: '#475569', valign: 'top', lineHeight: 1.25 }),
                baseQr(68.2, 29.8, 14.0, 14.0),
                baseShape('foot_bg', 'Footer Bar', 'rect', 0, 49.6, 86, 4.4, { fill: '#0f766e' }),
                baseField('f_blood', 'Blood Group', 'Blood Group', 4.5, 49.8, 30, 3.8, { prefix: 'Blood Group: ', color: '#fef3c7', fontSize: 5.4, fontWeight: '700' }),
                baseText('sig_txt', 'Principal Label', 52, 49.8, 30, 3.8, 'Principal Signature', { color: '#ffffff', fontSize: 5.4, fontWeight: '600', align: 'right' })
            ],
            backElements: getDefaultBackElements(86, 54, '#0f766e', '#f59e0b')
        },

        /* 6. Royal Blue Horizontal (Landscape 86×54 mm) */
        {
            id: 'blue-landscape',
            name: 'Indigo Horizontal',
            description: 'प्रीमियम इंडिगो लैंडस्केप (साफ़ ग्रिड और बड़ा QR)',
            orientation: 'landscape',
            widthMm: 86,
            heightMm: 54,
            bgColor: '#ffffff',
            bgImage: '',
            backBgColor: '#f8fafc',
            backBgImage: '',
            primaryColor: '#1d4ed8',
            accentColor: '#0f172a',
            elements: [
                baseShape('left_panel', 'Left Blue Column', 'rect', 0, 0, 27, 54, { fill: '#1d4ed8', fill2: '#1e3a8a' }),
                basePhoto(4.0, 6.2, 19.0, 23.5, { shape: 'circle', borderWidth: 0.9, borderColor: '#ffffff' }),
                baseField('f_id', 'ID No', 'Id No', 2.0, 31.0, 23.0, 3.6, { color: '#dbeafe', fontSize: 5.4, fontWeight: '700', align: 'center' }),
                baseQr(6.8, 35.6, 13.4, 13.4, { bgColor: '#ffffff', borderWidth: 0, radius: 1.2 }),
                baseLogo(30.2, 3.6, 10.5, 10.5, { bgColor: '#ffffff' }),
                baseText('school_title', 'School Name', 42, 3.8, 41, 6.4, '{{SCHOOL_NAME}}', { color: '#0f172a', fontSize: 9.0, fontWeight: '800', align: 'left', uppercase: true }),
                baseText('school_sub', 'Tagline', 42, 9.6, 41, 3.8, 'IDENTITY CARD • 2026-27', { color: '#1d4ed8', fontSize: 5.1, fontWeight: '700', align: 'left', letterSpacing: 0.4 }),
                baseShape('div', 'Header Divider', 'line', 30.5, 15.6, 51.5, 0.35, { fill: '#cbd5e1' }),
                baseField('f_name', 'Student Name', 'Student Name', 30.5, 17.5, 52, 6.0, { fontFamily: 'Poppins', fontSize: 10.8, fontWeight: '800', color: '#1e3a8a', align: 'left' }),
                baseField('f_class', 'Class', 'Class', 30.5, 23.8, 28, 3.8, { prefix: 'Class: ', fontSize: 6.4, fontWeight: '700', color: '#0f172a' }),
                baseField('f_roll', 'Roll No', 'Roll No', 59.0, 23.8, 23, 3.8, { prefix: 'Roll: ', fontSize: 6.4, fontWeight: '700', color: '#0f172a' }),
                baseField('f_father', 'Father Name', 'Father Name', 30.5, 28.4, 51, 3.6, { prefix: 'Father: ', fontSize: 6.2, fontWeight: '600', color: '#334155' }),
                baseField('f_dob', 'DOB', 'DOB', 30.5, 32.6, 28, 3.5, { prefix: 'DOB: ', fontSize: 6.1, fontWeight: '600', color: '#334155' }),
                baseField('f_blood', 'Blood Group', 'Blood Group', 59.0, 32.6, 23, 3.5, { prefix: 'Blood: ', fontSize: 6.1, fontWeight: '700', color: '#be123c' }),
                baseField('f_mob', 'Mobile', 'Mobile', 30.5, 36.8, 51, 3.5, { prefix: 'Mobile: ', fontSize: 6.1, fontWeight: '700', color: '#0f172a' }),
                baseField('f_addr', 'Address', 'Address', 30.5, 41.0, 51, 5.2, { prefix: 'Addr: ', fontSize: 5.5, fontWeight: '500', color: '#475569', valign: 'top' }),
                baseText('sig_txt', 'Principal Label', 52, 47.6, 30, 4.0, 'Principal Signature', { color: '#64748b', fontSize: 5.2, fontWeight: '700', align: 'right' })
            ],
            backElements: getDefaultBackElements(86, 54, '#1d4ed8', '#0f172a')
        }
    ];

    function cloneTemplate(tpl) {
        return JSON.parse(JSON.stringify(tpl));
    }

    function createBlankTemplate(widthMm, heightMm, bgImageDataUrl) {
        const w = Number(widthMm) || 54;
        const h = Number(heightMm) || 86;
        const isLandscape = w > h;
        return {
            id: uid('custom'),
            name: 'Custom Background',
            description: 'अपलोड की गई कस्टम टेम्पलेट',
            orientation: isLandscape ? 'landscape' : 'portrait',
            widthMm: w,
            heightMm: h,
            bgColor: '#ffffff',
            bgImage: bgImageDataUrl || '',
            backBgColor: '#ffffff',
            backBgImage: '',
            primaryColor: '#0f766e',
            accentColor: '#f59e0b',
            elements: [
                basePhoto(isLandscape ? 5 : (w - 22) / 2, isLandscape ? 14 : 24, 22, 26, { shape: 'rounded', radius: 2, borderWidth: 0.6, borderColor: '#0f766e' }),
                baseField('f_name', 'Student Name', 'Student Name', isLandscape ? 31 : 4, isLandscape ? 14 : 53, isLandscape ? w - 35 : w - 8, 6, { fontSize: 9.5, fontWeight: '800', align: isLandscape ? 'left' : 'center' }),
                baseField('f_class', 'Class', 'Class', isLandscape ? 31 : 6, isLandscape ? 21 : 60, isLandscape ? w - 35 : w - 12, 4, { prefix: 'Class: ', fontSize: 6.5, fontWeight: '700', align: isLandscape ? 'left' : 'center' }),
                baseField('f_father', 'Father Name', 'Father Name', isLandscape ? 31 : 6, isLandscape ? 26 : 65, isLandscape ? w - 35 : w - 12, 4, { prefix: 'Father: ', fontSize: 6.2 }),
                baseField('f_mob', 'Mobile', 'Mobile', isLandscape ? 31 : 6, isLandscape ? 31 : 70, isLandscape ? w - 35 : w - 12, 4, { prefix: 'Mob: ', fontSize: 6.2 }),
                baseQr(w - 17, h - 17, 13, 13)
            ],
            backElements: getDefaultBackElements(w, h, '#0f766e', '#f59e0b')
        };
    }

    global.IDCardTemplates = {
        BUILTIN_TEMPLATES,
        cloneTemplate,
        createBlankTemplate,
        baseText,
        baseField,
        baseShape,
        basePhoto,
        baseLogo,
        baseQr,
        uid
    };
})(window);
