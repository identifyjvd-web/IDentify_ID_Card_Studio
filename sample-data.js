/* IDentify° ID Card Studio — Built-in Demo Data (Works Offline) */
(function (global) {
    'use strict';

    function makePortraitSvg(initials, bg1, bg2, shirtColor, skinTone, hairColor, isFemale) {
        const hairBack = isFemale
            ? `<ellipse cx="150" cy="155" rx="68" ry="86" fill="${hairColor}"/>`
            : '';
        const hairTop = isFemale
            ? `<path d="M92,130 C92,68 208,68 208,130 C196,105 170,98 150,98 C130,98 104,105 92,130 Z" fill="${hairColor}"/>`
            : `<path d="M95,126 C95,68 205,68 205,126 C198,108 182,98 150,98 C122,98 104,108 95,126 Z" fill="${hairColor}"/>`;
        const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 360" width="300" height="360">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
  </defs>
  <rect width="300" height="360" fill="url(#bg)"/>
  <circle cx="150" cy="150" r="118" fill="#ffffff" opacity="0.08"/>
  ${hairBack}
  <path d="M40,360 C48,274 96,246 150,246 C204,246 252,274 260,360 Z" fill="${shirtColor}"/>
  <path d="M120,246 L150,292 L180,246 Z" fill="#ffffff" opacity="0.95"/>
  <path d="M144,256 L156,256 L160,318 L150,334 L140,318 Z" fill="#1e293b" opacity="0.85"/>
  <rect x="128" y="198" width="44" height="58" rx="18" fill="${skinTone}"/>
  <ellipse cx="98" cy="150" rx="12" ry="18" fill="${skinTone}"/>
  <ellipse cx="202" cy="150" rx="12" ry="18" fill="${skinTone}"/>
  <ellipse cx="150" cy="146" rx="54" ry="66" fill="${skinTone}"/>
  ${hairTop}
  <circle cx="131" cy="146" r="5" fill="#1f2937"/>
  <circle cx="169" cy="146" r="5" fill="#1f2937"/>
  <path d="M120,132 Q131,126 142,132" stroke="${hairColor}" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M158,132 Q169,126 180,132" stroke="${hairColor}" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M135,176 Q150,189 165,176" stroke="#8b4513" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <rect x="14" y="14" width="52" height="24" rx="12" fill="#0f172a" opacity="0.35"/>
  <text x="40" y="31" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" font-weight="700" fill="#ffffff">${initials}</text>
</svg>`.trim();
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    function makeDemoLogoSvg() {
        const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <circle cx="100" cy="100" r="94" fill="#ffffff" stroke="#0f766e" stroke-width="8"/>
  <circle cx="100" cy="100" r="78" fill="none" stroke="#d97706" stroke-width="3" stroke-dasharray="6 4"/>
  <path d="M100,42 L144,60 L144,104 C144,132 124,152 100,162 C76,152 56,132 56,104 L56,60 Z" fill="#0f766e"/>
  <path d="M100,54 L132,67 L132,102 C132,123 118,138 100,147 C82,138 68,123 68,102 L68,67 Z" fill="#10b981"/>
  <path d="M80,96 L100,86 L120,96 L120,124 Q109,117 100,124 Q91,117 80,124 Z" fill="#ffffff"/>
  <line x1="100" y1="86" x2="100" y2="124" stroke="#0f766e" stroke-width="3"/>
  <circle cx="100" cy="74" r="7" fill="#fbbf24"/>
</svg>`.trim();
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    const DEMO_SCHOOL = {
        name: 'Delhi Public School',
        tagline: 'Excellence in Education • Est. 1998',
        address: 'Civil Lines, Jaipur, Rajasthan - 302006',
        phone: '+91 98290 12345',
        website: 'www.dpsjaipur.edu.in',
        session: '2026-27',
        code: 'DPS',
        logoDataUrl: makeDemoLogoSvg(),
        principalLabel: 'Principal Signature'
    };

    const DEMO_RECORDS = [
        {
            'Sn': '101',
            'Id No': 'DPS-2026-101',
            'Student Name': 'Aarav Sharma',
            'Father Name': 'Rajesh Sharma',
            'Mother Name': 'Sunita Sharma',
            'Class': '10th',
            'Section': 'A',
            'Roll No': '12',
            'Admission No': 'ADM-4821',
            'DOB': '14-05-2011',
            'Gender': 'Male',
            'Mobile': '9829011223',
            'Blood Group': 'B+',
            'Address': '42, Vaishali Nagar, Jaipur',
            'School Name': 'Delhi Public School',
            'Status': 'Verified',
            _photoUrl: makePortraitSvg('AS', '#dbeafe', '#93c5fd', '#1e3a8a', '#f1c27d', '#1f2937', false)
        },
        {
            'Sn': '102',
            'Id No': 'DPS-2026-102',
            'Student Name': 'Ananya Verma',
            'Father Name': 'Manoj Verma',
            'Mother Name': 'Kavita Verma',
            'Class': '10th',
            'Section': 'A',
            'Roll No': '13',
            'Admission No': 'ADM-4822',
            'DOB': '22-08-2011',
            'Gender': 'Female',
            'Mobile': '9829022334',
            'Blood Group': 'O+',
            'Address': '18, Malviya Nagar, Jaipur',
            'School Name': 'Delhi Public School',
            'Status': 'Verified',
            _photoUrl: makePortraitSvg('AV', '#fce7f3', '#f9a8d4', '#0f766e', '#f5cba7', '#2c1810', true)
        },
        {
            'Sn': '103',
            'Id No': 'DPS-2026-103',
            'Student Name': 'Rohan Gupta',
            'Father Name': 'Sanjay Gupta',
            'Mother Name': 'Meena Gupta',
            'Class': '9th',
            'Section': 'B',
            'Roll No': '07',
            'Admission No': 'ADM-4905',
            'DOB': '03-11-2012',
            'Gender': 'Male',
            'Mobile': '9829033445',
            'Blood Group': 'A+',
            'Address': '105, Mansarovar, Jaipur',
            'School Name': 'Delhi Public School',
            'Status': 'Verified',
            _photoUrl: makePortraitSvg('RG', '#d1fae5', '#6ee7b7', '#065f46', '#e0ac69', '#111827', false)
        },
        {
            'Sn': '104',
            'Id No': 'DPS-2026-104',
            'Student Name': 'Priya Singh',
            'Father Name': 'Vikram Singh',
            'Mother Name': 'Neha Singh',
            'Class': '9th',
            'Section': 'A',
            'Roll No': '04',
            'Admission No': 'ADM-4910',
            'DOB': '19-02-2012',
            'Gender': 'Female',
            'Mobile': '9829044556',
            'Blood Group': 'AB+',
            'Address': '77, Bani Park, Jaipur',
            'School Name': 'Delhi Public School',
            'Status': 'Verified',
            _photoUrl: makePortraitSvg('PS', '#fef3c7', '#fcd34d', '#7c2d12', '#f1c27d', '#1c1917', true)
        },
        {
            'Sn': '105',
            'Id No': 'DPS-2026-105',
            'Student Name': 'Kabir Mehta',
            'Father Name': 'Deepak Mehta',
            'Mother Name': 'Pooja Mehta',
            'Class': '8th',
            'Section': 'C',
            'Roll No': '19',
            'Admission No': 'ADM-5012',
            'DOB': '09-07-2013',
            'Gender': 'Male',
            'Mobile': '9829055667',
            'Blood Group': 'O-',
            'Address': '29, Raja Park, Jaipur',
            'School Name': 'Delhi Public School',
            'Status': 'Verified',
            _photoUrl: makePortraitSvg('KM', '#e0e7ff', '#a5b4fc', '#312e81', '#e8be9e', '#292524', false)
        },
        {
            'Sn': '106',
            'Id No': 'DPS-2026-106',
            'Student Name': 'Diya Joshi',
            'Father Name': 'Amit Joshi',
            'Mother Name': 'Rekha Joshi',
            'Class': '8th',
            'Section': 'A',
            'Roll No': '09',
            'Admission No': 'ADM-5028',
            'DOB': '27-01-2013',
            'Gender': 'Female',
            'Mobile': '9829066778',
            'Blood Group': 'A-',
            'Address': '63, Shastri Nagar, Jaipur',
            'School Name': 'Delhi Public School',
            'Status': 'Verified',
            _photoUrl: makePortraitSvg('DJ', '#ccfbf1', '#5eead4', '#115e59', '#f5cba7', '#1f2937', true)
        },
        {
            'Sn': '107',
            'Id No': 'DPS-2026-107',
            'Student Name': 'Vikrant Yadav',
            'Father Name': 'Suresh Yadav',
            'Mother Name': 'Anita Yadav',
            'Class': '7th',
            'Section': 'B',
            'Roll No': '21',
            'Admission No': 'ADM-5140',
            'DOB': '12-09-2014',
            'Gender': 'Male',
            'Mobile': '9829077889',
            'Blood Group': 'B-',
            'Address': '14, Jagatpura, Jaipur',
            'School Name': 'Delhi Public School',
            'Status': 'Verified',
            _photoUrl: makePortraitSvg('VY', '#fee2e2', '#fca5a5', '#991b1b', '#d9a066', '#0f172a', false)
        },
        {
            'Sn': '108',
            'Id No': 'DPS-2026-108',
            'Student Name': 'Ishita Agarwal',
            'Father Name': 'Nitin Agarwal',
            'Mother Name': 'Shweta Agarwal',
            'Class': '7th',
            'Section': 'A',
            'Roll No': '02',
            'Admission No': 'ADM-5152',
            'DOB': '30-04-2014',
            'Gender': 'Female',
            'Mobile': '9829088990',
            'Blood Group': 'O+',
            'Address': '91, C-Scheme, Jaipur',
            'School Name': 'Delhi Public School',
            'Status': 'Verified',
            _photoUrl: makePortraitSvg('IA', '#f1f5f9', '#cbd5e1', '#1e293b', '#f5d0b5', '#2c1810', true)
        },
        {
            'Sn': '109',
            'Id No': 'DPS-2026-109',
            'Student Name': 'Arjun Nair',
            'Father Name': 'Ramesh Nair',
            'Mother Name': 'Lakshmi Nair',
            'Class': '10th',
            'Section': 'B',
            'Roll No': '15',
            'Admission No': 'ADM-4835',
            'DOB': '06-12-2011',
            'Gender': 'Male',
            'Mobile': '9829099001',
            'Blood Group': 'A+',
            'Address': '54, Sodala, Jaipur',
            'School Name': 'Delhi Public School',
            'Status': 'Verified',
            _photoUrl: makePortraitSvg('AN', '#dcfce7', '#86efac', '#14532d', '#d9a066', '#111827', false)
        },
        {
            'Sn': '110',
            'Id No': 'DPS-STF-001',
            'Student Name': 'Dr. Meera Kulkarni',
            'Father Name': 'Harish Kulkarni',
            'Class': 'Staff',
            'Designation': 'Senior Teacher',
            'DOB': '15-03-1986',
            'Gender': 'Female',
            'Mobile': '9829000112',
            'Blood Group': 'B+',
            'Address': '12, Tilak Nagar, Jaipur',
            'School Name': 'Delhi Public School',
            'Status': 'Verified',
            _isStaff: true,
            _photoUrl: makePortraitSvg('MK', '#e2e8f0', '#94a3b8', '#0f172a', '#e8be9e', '#1f2937', true)
        }
    ];

    global.IDCardSampleData = {
        DEMO_SCHOOL,
        DEMO_RECORDS,
        makeDemoLogoSvg
    };
})(window);
