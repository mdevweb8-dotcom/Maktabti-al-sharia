import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb } from 'pdf-lib';

export interface SampleBookSpec {
  fileName: string;
  title: string;
  author: string;
  muhaqqiq?: string;
  publisher?: string;
  pages: string[];
}

export const SAMPLE_ISLAMIC_BOOKS: SampleBookSpec[] = [
  {
    fileName: 'sahih_al_bukhari_sharh.pdf',
    title: 'فتح الباري في شرح صحيح البخاري',
    author: 'الإمام الحافظ ابن حجر العسقلاني',
    muhaqqiq: 'عبد العزيز بن باز',
    publisher: 'دار المعرفة للطباعة والنشر',
    pages: [
      'بسم الله الرحمن الرحيم\nاسم الكتاب: فتح الباري في شرح صحيح البخاري\nتأليف: الإمام الحافظ ابن حجر العسقلاني\nتحقيق: عبد العزيز بن باز\nالناشر: دار المعرفة للطباعة والنشر\n\nالمقدمة: هذا كتاب في شروح الحديث النبوي وبيان فقه صحيح البخاري ومصطلح الحديث وعلم الرجال وتخريج الأحاديث.',
      'باب كيف كان بدء الوحي إلى رسول الله صلى الله عليه وسلم\nحدثنا الحميدي عبد الله بن الزبير قال حدثنا سفيان قال حدثنا يحيى بن سعيد الأنصاري عن محمد بن إبراهيم التيمي عن علقمة بن وقاص الليثي قال سمعت عمر بن الخطاب رضي الله عنه على المنبر قال سمعت رسول الله صلى الله عليه وسلم يقول: إنما الأعمال بالنيات وإنما لكل امرئ ما نوى.\n\nشرح الحديث وفقهه: رواه البخاري ومسلم في الصحيحين، وفيه بيان وجوب الإخلاص في العبادات والمعاملات وحكم النية في الطهارة والصلاة والزكاة.',
      'فوائد حديثية وأصولية وفقهية\nيتناول هذا الباب مسائل الجرح والتعديل وأحوال الرواة في السند والمتن، كما يجمع بين فقه العبادات وشرح أحاديث النبي صلى الله عليه وسلم المتواترة والآحاد، مع تخريج الأحاديث وبيان الشواهد.',
    ],
  },
  {
    fileName: 'usul_al_fiqh_muwafaqat.pdf',
    title: 'الموافقات في أصول الشريعة',
    author: 'الإمام أبو إسحاق الشاطبي',
    muhaqqiq: 'مشهور حسن آل سلمان',
    publisher: 'دار ابن عفان',
    pages: [
      'بسم الله الرحمن الرحيم\nاسم الكتاب: الموافقات في أصول الشريعة\nتأليف: الإمام أبو إسحاق الشاطبي\nتحقيق: مشهور حسن آل سلمان\nالناشر: دار ابن عفان\n\nالمقدمة: كتاب مؤسس في أصول الفقه ومقاصد الشريعة والأدلة الشرعية والاجتهاد والتقليد.',
      'القسم الأول: المقدمات الأصولية والأدلة الشرعية\nأصول الفقه مبنية على الأدلة الشرعية من الكتاب والسنة والإجماع والقياس الشرعي والمصالح المرسلة والاستصحاب. وتشمل دلالات الألفاظ من العام والخاص والمطلق والمقيد والأمر والنهي والمنطوق والمفهوم.',
      'القسم الثاني: مقاصد الشريعة الإسلامية\nتكاليف الشريعة ترجع إلى حفظ مقاصدها في الخلق، وهي الضروريات الخمس: حفظ الدين والنفس والعقل والنسل والمال، ثم الحاجيات والتحسينيات، ومعرفة مراتب الاجتهاد والتعارض والترجيح.',
    ],
  },
  {
    fileName: 'riyad_al_salihin_nawawi.pdf',
    title: 'رياض الصالحين من كلام سيد المرسلين',
    author: 'الإمام يحيى بن شرف النووي',
    muhaqqiq: 'شعيب الأرنؤوط',
    publisher: 'مؤسسة الرسالة',
    pages: [
      'بسم الله الرحمن الرحيم\nاسم الكتاب: رياض الصالحين من كلام سيد المرسلين\nتأليف: الإمام يحيى بن شرف النووي\nتحقيق: شعيب الأرنؤوط\nالناشر: مؤسسة الرسالة\n\nالمقدمة: مختصر في الأحاديث الصحيحة في الآداب والأخلاق والتزكية والرقائق والعبادات.',
      'باب الإخلاص وإحضار النية في جميع الأعمال\nقال الله تعالى: وما أمروا إلا ليعبدوا الله مخلصين له الدين حنفاء ويقيموا الصلاة ويؤتوا الزكاة.\nعن أمير المؤمنين أبي حفص عمر بن الخطاب رضي الله عنه قال: سمعت رسول الله صلى الله عليه وسلم يقول إنما الأعمال بالنيات. رواه البخاري ومسلم.',
      'باب الصبر والتوبة وحسن الخلق\nيتضمن هذا الباب أحاديث نبوية في مكارم الأخلاق وبر الوالدين وصلة الرحم والزهد والورع وأعمال القلوب وفضل الصلاة والصدقة والذكر.',
    ],
  },
  {
    fileName: 'tafsir_ibn_kathir_fatiha.pdf',
    title: 'تفسير القرآن العظيم',
    author: 'الحافظ عماد الدين إسماعيل بن كثير',
    muhaqqiq: 'سامي بن محمد السلامة',
    publisher: 'دار طيبة للنشر',
    pages: [
      'بسم الله الرحمن الرحيم\nاسم الكتاب: تفسير القرآن العظيم\nتأليف: الحافظ عماد الدين إسماعيل بن كثير\nتحقيق: سامي بن محمد السلامة\nالناشر: دار طيبة للنشر\n\nالمقدمة: تفسير القرآن الكريم بالقرآن والسنة وأقوال الصحابة والتابعين، مع بيان أسباب النزول والقراءات وعلوم القرآن.',
      'تفسير سورة الفاتحة وهي مكية\nقال الله تعالى: الحمد لله رب العالمين الرحمن الرحيم مالك يوم الدين إياك نعبد وإياك نستعين اهدنا الصراط المستقيم.\nتتضمن الآيات بيان توحيد الربوبية وتوحيد الألوهية والأسماء والصفات وأهمية الصلاة بقراءة الفاتحة.',
    ],
  },
  {
    fileName: 'aqeedah_wasitiyyah.pdf',
    title: 'العقيدة الواسطية',
    author: 'شيخ الإسلام ابن تيمية',
    muhaqqiq: 'محمد خليل هراس',
    publisher: 'دار الهجرة',
    pages: [
      'بسم الله الرحمن الرحيم\nاسم الكتاب: العقيدة الواسطية\nتأليف: شيخ الإسلام ابن تيمية\nتحقيق: محمد خليل هراس\nالناشر: دار الهجرة\n\nالمقدمة: بيان عقيدة أهل السنة والجماعة في التوحيد والإيمان والأسماء والصفات والقدر واليوم الآخر.',
      'فصل في الإيمان بالله وأسمائه وصفاته\nمن الإيمان بالله الإيمان بما وصف به نفسه في كتابه وبما وصفه به رسوله محمد صلى الله عليه وسلم من غير تحريف ولا تعطيل ومن غير تكييف ولا تمثيل، وإثبات توحيد الألوهية وتوحيد الربوبية وأركان الإيمان والقضاء والقدر.',
    ],
  },
  {
    fileName: 'fiqh_al_ibadat_salah.pdf',
    title: 'الشرح الفقهي الميسر في الطهارة والصلاة',
    author: 'الشيخ محمد بن صالح العثيمين',
    publisher: 'مؤسسة الشيخ ابن عثيمين',
    pages: [
      'بسم الله الرحمن الرحيم\nاسم الكتاب: الشرح الفقهي الميسر في الطهارة والصلاة\nتأليف: الشيخ محمد بن صالح العثيمين\nالناشر: مؤسسة الشيخ ابن عثيمين\n\nالمقدمة: دراسة في فقه العبادات تتناول كتاب الطهارة والوضوء والغسل والتيمم وكتاب الصلاة وشروطها وأركانها وواجباتها.',
      'كتاب الطهارة وكتاب الصلاة\nالطهارة شرط لصحة الصلاة، ويجب على المسلم تعلم أحكام الوضوء وصفة الصلاة وأركانها وواجباتها ومبطلاتها، إضافة إلى أحكام الزكاة والصيام والحج وفق الأدلة من الكتاب والسنة.',
    ],
  },
  {
    fileName: 'unclassified_invoice_sample.pdf',
    title: 'Monthly Office Supply Invoice 2026',
    author: 'Accounting Department',
    pages: [
      'فاتورة ضريبية رقم 2026-884\nMonthly Office Supply Invoice\nVendor: Stationery Warehouse LLC\nSubtotal: 450.00 USD\nTax: 45.00 USD\nTotal Due: 495.00 USD\nPayment terms: Net 30 days.',
    ],
  },
];

let cachedFontBytes: ArrayBuffer | null = null;

async function loadArabicFontBytes(): Promise<ArrayBuffer> {
  if (cachedFontBytes) return cachedFontBytes;
  const res = await fetch('/fonts/NotoNaskhArabic-Regular.ttf');
  if (!res.ok) {
    throw new Error('تعذر تحميل الخط العربي المحلي لإنشاء ملفات الاختبار.');
  }
  cachedFontBytes = await res.arrayBuffer();
  return cachedFontBytes;
}

export async function generateRealArabicPdfBuffer(spec: SampleBookSpec): Promise<ArrayBuffer> {
  const fontBytes = await loadArabicFontBytes();
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const arabicFont = await pdfDoc.embedFont(fontBytes, { subset: false });

  pdfDoc.setTitle(spec.title);
  pdfDoc.setAuthor(spec.author);
  if (spec.muhaqqiq) pdfDoc.setSubject(`تحقيق: ${spec.muhaqqiq}`);

  for (let pIdx = 0; pIdx < spec.pages.length; pIdx++) {
    const page = pdfDoc.addPage([595.28, 841.89]);
    const { width, height } = page.getSize();

    // Subtle Islamic page frame
    page.drawRectangle({
      x: 34,
      y: 34,
      width: width - 68,
      height: height - 68,
      borderColor: rgb(0.055, 0.302, 0.227),
      borderWidth: 1.2,
    });

    const lines = spec.pages[pIdx].split('\n');
    let cursorY = height - 80;

    for (let lIdx = 0; lIdx < lines.length; lIdx++) {
      const line = lines[lIdx].trim();
      if (!line) {
        cursorY -= 14;
        continue;
      }

      // Wrap long lines cleanly at ~65 chars for readable PDF pages
      const words = line.split(' ');
      const wrappedLines: string[] = [];
      let current = '';
      for (const word of words) {
        if ((current + ' ' + word).trim().length > 62) {
          wrappedLines.push(current.trim());
          current = word;
        } else {
          current = (current + ' ' + word).trim();
        }
      }
      if (current.trim()) wrappedLines.push(current.trim());

      const isHeader = pIdx === 0 && lIdx <= 4;
      const fontSize = isHeader && lIdx === 1 ? 18 : 13;

      for (const wLine of wrappedLines) {
        if (cursorY < 70) break;
        const textWidth = arabicFont.widthOfTextAtSize(wLine, fontSize);
        const drawX = Math.max(52, width - 56 - textWidth);
        page.drawText(wLine, {
          x: drawX,
          y: cursorY,
          size: fontSize,
          font: arabicFont,
          color: isHeader && lIdx === 1 ? rgb(0.055, 0.302, 0.227) : rgb(0.11, 0.14, 0.12),
        });
        cursorY -= fontSize * 1.65;
      }
    }

    // Footer page number
    const pageLabel = `${pIdx + 1}`;
    page.drawText(pageLabel, {
      x: width / 2 - 4,
      y: 44,
      size: 10,
      font: arabicFont,
      color: rgb(0.45, 0.45, 0.42),
    });
  }

  const bytes = await pdfDoc.save();
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/**
 * Generates an intentionally image-only (empty text layer) PDF for testing OCR-needed handling.
 */
export async function generateImageOnlyPdfBuffer(): Promise<ArrayBuffer> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  page.drawRectangle({
    x: 60,
    y: 120,
    width: 475,
    height: 600,
    color: rgb(0.94, 0.92, 0.87),
    borderColor: rgb(0.55, 0.45, 0.25),
    borderWidth: 2,
  });
  const bytes = await pdfDoc.save();
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/**
 * Generates intentionally corrupted bytes for testing error resilience.
 */
export function generateCorruptedPdfBuffer(): ArrayBuffer {
  const encoder = new TextEncoder();
  const badBytes = encoder.encode('%PDF-1.4\nCORRUPTED_STREAM_WITHOUT_XREF_OR_PAGES');
  return badBytes.buffer;
}
