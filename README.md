# IDentify° ID Card Studio (Standalone)

Yeh ek **alag standalone module** hai jo मौजूदा IDentify° सॉफ्टवेयर की किसी भी फ़ाइल को छुए बिना बनाया गया है।

## फ़ीचर्स
- **IDentify° ZIP Auto-Import:** एक्सपोर्ट की गई `.zip` फ़ाइल में से `Data_Export_*.xlsx` (`Completed_Data` + `Staff`), `Photos/` और `QR_Codes/` अपने-आप पढ़कर मैच करता है।
- **Excel + Photos फ़ोल्डर सपोर्ट:** अलग-अलग `.xlsx`/`.xls`/`.csv` और इमेज फ़ोल्डर भी सपोर्ट करता है।
- **6 रेडीमेड डिज़ाइन (CR80 Portrait 54×86 mm & Landscape 86×54 mm)** + अपनी **कस्टम बैकग्राउंड इमेज** (आगे और पीछे) अपलोड करने की सुविधा।
- **ड्रैग-एंड-ड्रॉप एडिटर:** फ़ोटो, QR, लोगो, शेप और टेक्स्ट को ड्रैग/रीसाइज़, स्नैप-गाइड, Arrow-Key नज, लेयर ऑर्डर, और JSON सेव/लोड।
- **JPG, PDF और असली लेयर वाली Photoshop PSD (तीनों फ़ॉर्मेट):**
  - **सिंगल-सिंगल:** 1 कार्ड या सभी चुने हुए कार्ड्स (JPG ZIP / मल्टी-पेज PDF / PSD ZIP)
  - **A4 शीट लेआउट:** ऑटो ग्रिड (सीधा 3×3 = 9 कार्ड, आड़ा 2×4 = 8 या A4 लैंडस्केप में 3×3 = 9), कट मार्क्स, बॉर्डर लाइन, और Duplex बैक-साइड मिररिंग। A4 PSD में हर कार्ड **अलग Photoshop फ़ोल्डर (Group)** में 11+ एडिटेबल टेक्स्ट लेयर्स के साथ आता है!
- **100% ऑफ़लाइन & Vercel CSP फ्रेंडली:** सभी लाइब्रेरीज़ (`xlsx`, `jszip`, `jspdf`, `qrious`, `ag-psd`) `vendor/` फ़ोल्डर के अंदर बंडल की गई हैं।

## बाद में मेन सॉफ्टवेयर (`Admin_Panel.html` / `School_Panel.html`) से कैसे जोड़ें?

```js
// तरीका 1: नया टैब/विंडो खोलकर सीधे डेटा भेजें
const win = window.open('./id-card-studio/index.html', '_blank');
win.addEventListener('load', () => {
    win.IDentifyCardStudio.loadRecords(db, {
        name: schoolConfig.name,
        code: schoolConfig.code,
        logoDataUrl: schoolConfig.logo
    });
});

// तरीका 2: iframe के अंदर postMessage से डेटा भेजें
iframe.contentWindow.postMessage({
    type: 'IDENTIFY_LOAD_RECORDS',
    records: db,
    schoolMeta: { name: schoolConfig.name, code: schoolConfig.code }
}, window.location.origin);
```
