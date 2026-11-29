import {normalizeSearchText, subCategoryParentId} from '@/lib/categories';
import type {Category, SubCategory} from '@/types';

export type PredictionConfidence = 'high' | 'medium' | 'low';

export interface CategoryPrediction {
  category: Category;
  subCategory: SubCategory | null;
  score: number;
  confidence: PredictionConfidence;
  matchedTerms: string[];
}

export interface PredictCategoryOptions {
  title: string;
  description?: string;
  /** When set, biases predictions toward subcategories inside this category. */
  preferredCategoryId?: string | null;
  /** Maximum number of ranked suggestions to return (default 3). */
  limit?: number;
}

interface KeywordRule {
  /** Patterns tested against normalized category English + Arabic name. */
  categoryMatchers: string[];
  /** Patterns tested against normalized subcategory English + Arabic name. */
  subCategoryMatchers?: string[];
  /** Optional exclusion patterns so generic rules don't match specialized sibling subcategories. */
  excludeSubCategoryMatchers?: string[];
  /** Bilingual terms (Arabic, Syrian colloquial, English) that signal this target. */
  terms: string[];
  /** Relative weight for each matched term. */
  weight: number;
}

/**
 * Bilingual keyword & brand rules mapped dynamically to whatever categories
 * and subcategories the backend serves (no hardcoded UUIDs).
 */
const KEYWORD_RULES: KeywordRule[] = [
  // ---- Property: types ----
  {
    categoryMatchers: ['propert', 'عقار'],
    subCategoryMatchers: ['apartment', 'شقق'],
    terms: [
      'شقة', 'شقه', 'شقق', 'طابق', 'طابقية', 'دوبلكس', 'استوديو', 'بنتهاوس',
      'ملحق', 'كسوة', 'سوبر ديلوكس', 'غرف وصالون', 'غرفتين وصالون', 'ثلاث غرف',
      'apartment', 'flat', 'studio', 'duplex', 'penthouse', 'condo',
    ],
    weight: 10,
  },
  {
    categoryMatchers: ['propert', 'عقار'],
    subCategoryMatchers: ['house', 'villa', 'منازل', 'فلل'],
    terms: [
      'فيلا', 'فلة', 'فله', 'فلل', 'منزل', 'منازل', 'بيت عربي', 'بيت مستقل',
      'بيت', 'دار', 'house', 'villa', 'townhouse', 'mansion', 'home',
    ],
    weight: 9,
  },
  {
    categoryMatchers: ['propert', 'عقار'],
    subCategoryMatchers: ['room', 'غرف'],
    terms: [
      'غرفة', 'غرفه', 'سكن طلاب', 'سكن شباب', 'سكن بنات', 'سرير للايجار',
      'مشاركة سكن', 'room', 'roommate', 'shared room', 'bedspace',
    ],
    weight: 10,
  },
  {
    categoryMatchers: ['propert', 'عقار'],
    subCategoryMatchers: ['farm', 'مزارع'],
    terms: [
      'مزرعة', 'مزرعه', 'مزارع', 'بستان', 'مزرعة مع مسبح', 'شاليه مزرعة',
      'farm', 'farmhouse', 'orchard', 'ranch',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['propert', 'عقار'],
    subCategoryMatchers: ['vacation', 'short-term', 'عطلات', 'قصيره'],
    terms: [
      'شاليه', 'شاليهات', 'ايجار يومي', 'إيجار يومي', 'عطلات', 'عطلة',
      'مصيف', 'مسبح يومي', 'يومي', 'سياحي', 'فندقي', 'شقة فندقية',
      'vacation', 'short term', 'short-term', 'airbnb', 'chalet', 'daily rent', 'holiday',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['propert', 'عقار'],
    subCategoryMatchers: ['land', 'اراضي', 'ارض'],
    terms: [
      'أرض', 'ارض', 'أراضي', 'اراضي', 'مقسم', 'مقاسم', 'دونم', 'قطعة أرض',
      'قطعة ارض', 'ارض زراعية', 'ارض صناعية', 'ارض سكنية', 'طابو أخضر',
      'land', 'plot', 'acre', 'lot',
    ],
    weight: 10,
  },
  {
    categoryMatchers: ['propert', 'عقار'],
    subCategoryMatchers: ['commercial', 'تجاري', 'التجاريه'],
    terms: [
      'محل', 'محلات', 'مكتب', 'مكاتب', 'مستودع', 'مخزن', 'عيادة', 'عياده',
      'صيدلية', 'مطعم', 'كافيه', 'معمل', 'ورشة', 'صالة عرض', 'عقار تجاري',
      'فروغ', 'commercial', 'shop', 'store', 'office', 'warehouse', 'clinic', 'showroom',
    ],
    weight: 10,
  },
  {
    categoryMatchers: ['propert', 'عقار'],
    subCategoryMatchers: ['building', 'مباني'],
    terms: [
      'بناء كامل', 'بناية', 'بنايه', 'عمارة', 'عماره', 'مبنى', 'مباني', 'برج',
      'building', 'tower', 'block',
    ],
    weight: 11,
  },

  // ---- Vehicles ----
  {
    categoryMatchers: ['vehicle', 'سيار'],
    subCategoryMatchers: ['suv', 'crossover', 'الدفع الرباعي', 'كروس'],
    terms: [
      'دفع رباعي', 'كروس اوفر', 'كروس أوفر', 'جيب', 'رنج روفر', 'رانج روفر',
      'سبورتاج', 'توسون', 'توسان', 'سانتافي', 'سنتافي', 'سورينتو', 'لاندكروزر',
      'برادو', 'باجيرو', 'راف فور', 'باترول', 'اكس تريل', 'قاشقاي', 'تاهو',
      'يوكن', 'كايين', 'اكس 5', 'اكس 6', 'x5', 'x6', 'q7', 'q5', 'glc', 'gle',
      'suv', 'crossover', '4x4', '4wd', 'awd', 'jeep', 'range rover', 'sportage',
      'tucson', 'santafe', 'santa fe', 'sorento', 'land cruiser', 'prado', 'rav4', 'patrol',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['vehicle', 'سيار'],
    subCategoryMatchers: ['electric', 'الكهربائيه'],
    terms: [
      'سيارة كهربائية', 'سياره كهربائيه', 'كهربائية', 'كهربائيه', 'تسلا',
      'بي واي دي', 'اي دي 4', 'id4', 'id.4', 'id6', 'tesla', 'byd', 'electric vehicle',
      'electric car', 'ev car', 'ev',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['vehicle', 'سيار'],
    subCategoryMatchers: ['motorcycle', 'scooter', 'الدراجات الناريه'],
    terms: [
      'موتور', 'موتورات', 'دراجة نارية', 'دراجه ناريه', 'دراجات نارية', 'فسبا',
      'ياماها', 'كاواساكي', 'سوزوكي موتور', 'هوندا موتور', 'دوكاتي', 'بارت',
      'motorcycle', 'motorbike', 'moto', 'vespa', 'yamaha', 'kawasaki', 'ducati', 'harley',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['vehicle', 'سيار'],
    subCategoryMatchers: ['pickup', 'شاحنات صغيره'],
    terms: [
      'بيك اب', 'بيكاب', 'بيك أب', 'هايلكس', 'هايلوكس', 'ديمكس', 'دي ماكس',
      'نافارا', 'رينجر', 'توندرا', 'فورد اف 150', 'pickup', 'pick-up', 'hilux',
      'd-max', 'dmax', 'navara', 'ranger', 'f150', 'f-150', 'l200',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['vehicle', 'سيار'],
    subCategoryMatchers: ['truck', 'lorr', 'الشاحنات'],
    excludeSubCategoryMatchers: ['pickup', 'شاحنات صغيره'],
    terms: [
      'شاحنة', 'شاحنه', 'شاحنات', 'قلاب', 'تريلا', 'رأس قاطرة', 'براد شحن',
      'قاطرة', 'مقطورة', 'اكتروس', 'فولفو شاحنة', 'مان شاحنة', 'truck', 'lorry', 'actros',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['vehicle', 'سيار'],
    subCategoryMatchers: ['van', 'عربات'],
    terms: [
      'فان', 'فانات', 'اتش ون', 'h1', 'h-1', 'سبرنتر', 'ترانزيت', 'ستاركس',
      'كارنفال', 'van', 'minivan', 'sprinter', 'transit', 'starex', 'transporter',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['vehicle', 'سيار'],
    subCategoryMatchers: ['bus', 'minibus', 'الحافلات'],
    terms: [
      'باص', 'باصات', 'ميكروباص', 'سرفيس', 'حافلة', 'حافله', 'بولمان', 'كوستر',
      'bus', 'minibus', 'coaster', 'coach',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['vehicle', 'سيار'],
    subCategoryMatchers: ['accessor', 'اكسسوارات المركبات'],
    terms: [
      'اكسسوارات سيارة', 'إكسسوارات سيارة', 'فرش سيارة', 'شاشة سيارة', 'كاميرا سيارة',
      'تظليل', 'دعاسات', 'غطاء سيارة', 'car accessories', 'dashcam', 'seat cover', 'car stereo',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['vehicle', 'سيار'],
    subCategoryMatchers: ['cars', 'سيارات'],
    excludeSubCategoryMatchers: [
      'suv', 'crossover', 'الدفع الرباعي', 'كروس', 'electric', 'الكهربائيه',
      'pickup', 'truck', 'van', 'bus', 'motorcycle', 'accessor',
    ],
    terms: [
      'سيارة', 'سياره', 'سيارات', 'سيدان', 'هاتشباك', 'كوبيه', 'كيا', 'هيونداي',
      'هونداي', 'تويوتا', 'مرسيدس', 'بي ام دبليو', 'بي ام', 'اودي', 'أودي',
      'هوندا', 'نيسان', 'مازدا', 'فولكس', 'فولكس فاغن', 'غولف', 'جولف', 'باسات',
      'سوناتا', 'النترا', 'افانتي', 'أفانتي', 'اكسنت', 'ريو', 'سيراتو', 'فورتي',
      'كورولا', 'كامري', 'يارس', 'بيجو', 'رينو', 'سيتروين', 'أوبل', 'اوبل',
      'شيفروليه', 'فورد', 'سوزوكي', 'ميتسوبيشي', 'لانسر', 'سكودا', 'سابا', 'شام',
      'سمند', 'دايو', 'اوتوماتيك', 'اتوماتيك', 'قير عادي', 'خالية العلام',
      'car', 'sedan', 'hatchback', 'coupe', 'kia', 'hyundai', 'toyota', 'mercedes',
      'benz', 'bmw', 'audi', 'honda', 'nissan', 'mazda', 'volkswagen', 'vw', 'golf',
      'passat', 'sonata', 'elantra', 'accent', 'rio', 'cerato', 'corolla', 'camry',
      'peugeot', 'renault', 'opel', 'chevrolet', 'ford', 'suzuki', 'mitsubishi', 'skoda',
    ],
    weight: 9,
  },

  // ---- Spare Parts ----
  {
    categoryMatchers: ['spare', 'قطع الغيار'],
    terms: [
      'قطع غيار', 'قطعة غيار', 'غيار', 'موتور سيارة', 'محرك سيارة', 'دينمو',
      'سلف', 'رادياتير', 'رديتر', 'فرامل', 'فحمات', 'دواليب', 'دولاب', 'كوشوك',
      'اطارات', 'إطارات', 'جنط', 'جنوط', 'بطارية سيارة', 'مصباح', 'فانوس',
      'طبون', 'صدام', 'بمبر', 'رفرف', 'مرايا سيارة', 'قير', 'علبة سرعة',
      'فلتر زيت', 'بواجي', 'كوليه', 'مقص', 'مساعد', 'امورتيسور',
      'spare part', 'spare parts', 'auto parts', 'bumper', 'headlight', 'taillight',
      'brake', 'alternator', 'radiator', 'tire', 'tyre', 'rim', 'alloy wheel', 'gearbox',
    ],
    weight: 12,
  },

  // ---- Electronics ----
  {
    categoryMatchers: ['electron', 'الكترون'],
    subCategoryMatchers: ['phone', 'تلفونات'],
    terms: [
      'موبايل', 'موبايلات', 'جوال', 'جوالات', 'هاتف', 'تلفون', 'تلفونات',
      'ايفون', 'آيفون', 'ايفون 15', 'ايفون 14', 'ايفون 13', 'ايفون 16',
      'سامسونج', 'سامسونغ', 'غالاكسي', 'جالاكسي', 'شاومي', 'ريدمي', 'بوكو',
      'اوبو', 'أوبو', 'هواوي', 'هونر', 'ريلمي', 'انفنكس', 'تكنو', 'نوكيا',
      'ون بلس', 'بكسل', 'جمركة', 'مجمرك',
      'phone', 'smartphone', 'mobile', 'iphone', 'samsung', 'galaxy', 'xiaomi',
      'redmi', 'poco', 'oppo', 'huawei', 'honor', 'realme', 'oneplus', 'pixel', 'nokia',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['electron', 'الكترون'],
    subCategoryMatchers: ['tablet', 'تابلت'],
    terms: [
      'تابلت', 'تاب', 'ايباد', 'آيباد', 'ايباد برو', 'ايباد اير', 'غالاكسي تاب',
      'tablet', 'ipad', 'galaxy tab', 'matepad',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['electron', 'الكترون'],
    subCategoryMatchers: ['television', 'التلفاز'],
    terms: [
      'تلفزيون', 'تلفاز', 'شاشة سمارت', 'شاشة تلفزيون', 'سمارت تي في',
      'شاشة 55', 'شاشة 65', 'شاشة 43', 'شاشة 50', 'شاشة 32', 'رسيفر',
      'tv', 'television', 'smart tv', 'oled', 'qled', '4k tv', 'led tv',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['electron', 'الكترون'],
    subCategoryMatchers: ['laptops & computers', 'الكمبيوتر المحموله واجهزه الكمبيوتر'],
    terms: [
      'كمبيوتر', 'حاسوب', 'بي سي', 'كمبيوتر مكتبي', 'تجميعة', 'تجميعه', 'كيس كمبيوتر',
      'كرت شاشة', 'كرت شاشه', 'شاشة كمبيوتر', 'معالج', 'رامات', 'ماذربورد', 'بلايستيشن',
      'computer', 'desktop', 'pc', 'gaming pc', 'workstation', 'monitor', 'gpu', 'rtx',
      'cpu', 'motherboard', 'imac',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['electron', 'الكترون'],
    subCategoryMatchers: ['laptops', 'لابتوبات'],
    excludeSubCategoryMatchers: ['computers', 'اجهزه الكمبيوتر'],
    terms: [
      'لابتوب', 'لاب توب', 'لابتوبات', 'ماك بوك', 'ماكبوك', 'ديل', 'اتش بي',
      'لينوفو', 'اسوس', 'أسوس', 'ايسر', 'أيسر', 'ثينك باد', 'ام اس اي',
      'laptop', 'laptops', 'macbook', 'notebook', 'thinkpad', 'dell', 'hp',
      'lenovo', 'asus', 'acer', 'msi', 'ultrabook',
    ],
    weight: 12,
  },

  // ---- New & Used ----
  {
    categoryMatchers: ['new & used', 'جديد و مستعمل'],
    subCategoryMatchers: ['sofa', 'chair', 'الارائك', 'الكراسي'],
    terms: [
      'كنب', 'كنباية', 'كنبايه', 'كنبايات', 'طقم كنب', 'طقم جلوس', 'صالون',
      'أريكة', 'اريكه', 'كرسي', 'كراسي', 'كرسي مكتب', 'كرسي قيمنق', 'طاولة سفرة',
      'sofa', 'couch', 'chair', 'chairs', 'armchair', 'sectional', 'recliner',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['new & used', 'جديد و مستعمل'],
    subCategoryMatchers: ['bed', 'mattress', 'الاسره', 'المراتب'],
    terms: [
      'سرير', 'تخت', 'أسرة', 'اسره', 'فرشة', 'فرشه', 'مرتبة', 'مرتبه',
      'غرفة نوم', 'غرفه نوم', 'خزانة ملابس', 'كومودينو',
      'bed', 'beds', 'mattress', 'bedroom', 'bunk bed',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['new & used', 'جديد و مستعمل'],
    subCategoryMatchers: ['clothing', 'ملابس'],
    terms: [
      'ملابس', 'البسة', 'ألبسة', 'فستان', 'فستان سهرة', 'فستان زفاف', 'عباية',
      'جاكيت', 'معطف', 'بنطال', 'جينز', 'قميص', 'كنزة', 'تيشيرت', 'بدلة',
      'طقم رجالي', 'طقم نسائي', 'ملابس أطفال', 'ملابس اطفال', 'حجاب', 'شال',
      'clothing', 'clothes', 'dress', 'jacket', 'coat', 'shirt', 't-shirt', 'jeans', 'suit', 'hoodie',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['new & used', 'جديد و مستعمل'],
    subCategoryMatchers: ['footwear', 'الاحذيه'],
    terms: [
      'حذاء', 'أحذية', 'احذيه', 'بوط', 'بوط رياضي', 'كندرة', 'كندره', 'صندل',
      'كعب', 'شحاطة', 'سبادري', 'نايك', 'اديداس', 'بوما', 'سكيتشرز',
      'shoes', 'shoe', 'sneakers', 'boots', 'sandals', 'heels', 'footwear', 'nike', 'adidas',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['new & used', 'جديد و مستعمل'],
    subCategoryMatchers: ['jewelry', 'مجوهرات'],
    terms: [
      'مجوهرات', 'ساعة يد', 'ساعه يد', 'ساعة', 'ساعه', 'رولكس', 'كاسيو', 'ساعة ذكية',
      'خاتم', 'ذهب', 'فضة', 'فضه', 'سلسال', 'اسوارة', 'سوار', 'حلق', 'نظارة شمسية',
      'شنطة', 'حقيبة', 'حقيبه', 'محفظة', 'اكسسوارات',
      'jewelry', 'jewellery', 'watch', 'ring', 'necklace', 'bracelet', 'gold', 'silver',
      'sunglasses', 'handbag', 'bag', 'wallet', 'rolex', 'casio',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['new & used', 'جديد و مستعمل'],
    subCategoryMatchers: ['cosmetic', 'التجميل'],
    terms: [
      'مكياج', 'ميك اب', 'عطر', 'عطور', 'برفان', 'مستحضرات تجميل', 'تجميل',
      'كريم بشرة', 'سيروم', 'شامبو', 'ماكينة حلاقة', 'سيشوار',
      'cosmetics', 'makeup', 'perfume', 'fragrance', 'skincare', 'lipstick', 'serum',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['new & used', 'جديد و مستعمل'],
    subCategoryMatchers: ['toy', 'العاب'],
    terms: [
      'لعبة', 'لعبه', 'ألعاب', 'العاب', 'ألعاب أطفال', 'دمية', 'دبدوب', 'ليغو',
      'سيارة أطفال', 'سيارة اطفال', 'عرباية اطفال', 'بلايستيشن', 'اكس بوكس',
      'toy', 'toys', 'lego', 'doll', 'puzzle', 'board game', 'playstation', 'ps5', 'ps4', 'xbox',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['new & used', 'جديد و مستعمل'],
    subCategoryMatchers: ['book', 'novel', 'الكتب', 'الروايات'],
    terms: [
      'كتاب', 'كتب', 'رواية', 'روايه', 'روايات', 'مكتبة كتب', 'منهاج', 'بكالوريا',
      'مراجع جامعية', 'قصص', 'قاموس', 'book', 'books', 'novel', 'textbook', 'manga',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['new & used', 'جديد و مستعمل'],
    subCategoryMatchers: ['bicycle', 'دراجات'],
    terms: [
      'بسكليت', 'بسكليتة', 'بسكليته', 'دراجة هوائية', 'دراجه هوائيه', 'دراجة',
      'دراجه', 'دراجات', 'سيكل', 'bicycle', 'bike', 'mountain bike', 'bmx', 'cycling',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['new & used', 'جديد و مستعمل'],
    subCategoryMatchers: ['scooter', 'سكوترات'],
    terms: [
      'سكوتر', 'سكوترات', 'سكوتر كهربائي', 'سكوتر اطفال', 'هوفربورد',
      'kick scooter', 'electric scooter', 'e-scooter', 'hoverboard',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['new & used', 'جديد و مستعمل'],
    subCategoryMatchers: ['gym', 'رياضيه'],
    terms: [
      'معدات رياضية', 'معدات رياضيه', 'جهاز مشي', 'تريدميل', 'دمبل', 'أوزان',
      'اوزان', 'بار حديد', 'بنش', 'رياضة', 'نادي رياضي', 'دراجة رياضية',
      'gym', 'treadmill', 'dumbbell', 'weights', 'barbell', 'fitness equipment', 'workout',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['new & used', 'جديد و مستعمل'],
    subCategoryMatchers: ['tool', 'equipment', 'الادوات', 'المعدات'],
    terms: [
      'أدوات', 'ادوات', 'عدة', 'عده', 'دريل', 'مثقاب', 'صاروخ قص', 'منشار',
      'مولدة', 'مولده', 'مولد كهرباء', 'طاقة شمسية', 'طاقه شمسيه', 'ألواح شمسية',
      'الواح شمسيه', 'انفرتر', 'إنفرتر', 'بطارية ليثيوم', 'بطاريات طاقة',
      'ماكينة', 'ماكينه', 'كمبريسر', 'مضخة ماء', 'مكيف', 'غسالة', 'براد', 'ثلاجة',
      'tools', 'drill', 'saw', 'generator', 'solar panel', 'inverter', 'compressor', 'equipment',
    ],
    weight: 10,
  },

  // ---- Pets ----
  {
    categoryMatchers: ['pet', 'الحيوانات'],
    subCategoryMatchers: ['bird', 'طيور'],
    terms: [
      'طير', 'طيور', 'عصفور', 'عصافير', 'كناري', 'ببغاء', 'كاسكو', 'كوكاتيل',
      'حمام', 'زاجل', 'دجاج', 'صيصان', 'بط', 'فري', 'قفص طيور',
      'bird', 'birds', 'parrot', 'canary', 'budgie', 'pigeon', 'chicken', 'cockatiel',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['pet', 'الحيوانات'],
    subCategoryMatchers: ['fish', 'الاسماك'],
    terms: [
      'سمك', 'أسماك', 'اسماك', 'سمك زينة', 'حوض سمك', 'اكواريوم',
      'fish', 'aquarium', 'goldfish', 'guppy',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['pet', 'الحيوانات'],
    subCategoryMatchers: ['cattle', 'مواشي'],
    terms: [
      'غنم', 'أغنام', 'اغنام', 'خروف', 'خراف', 'كبش', 'نعجة', 'بقر', 'بقرة',
      'عجل', 'عجول', 'ماعز', 'جدي', 'حصان', 'خيل', 'فرس', 'مهر', 'مواشي', 'جمل',
      'cattle', 'cow', 'sheep', 'lamb', 'goat', 'horse', 'livestock', 'calf',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['pet', 'الحيوانات'],
    subCategoryMatchers: ['feed', 'اعلاف'],
    terms: [
      'علف', 'أعلاف', 'اعلاف', 'طعام قطط', 'طعام كلاب', 'دراي فود', 'أكل قطط',
      'اكل قطط', 'رمل قطط', 'شعير علف', 'تبن', 'ذرة صفراء',
      'animal feed', 'pet food', 'cat food', 'dog food', 'fodder', 'hay',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['pet', 'الحيوانات'],
    subCategoryMatchers: ['pet', 'اليفة', 'اليفه'],
    terms: [
      'قطة', 'قطه', 'قطط', 'قط', 'بسة', 'بسه', 'شيرازي', 'سكوتش فولد', 'كلب',
      'كلاب', 'جرو', 'جيرمن', 'هاسكي', 'بيتبول', 'لولو', 'أرنب', 'ارنب', 'هامستر',
      'سلحفاة', 'حيوان أليف', 'cat', 'kitten', 'dog', 'puppy', 'husky', 'german shepherd',
      'persian cat', 'rabbit', 'hamster', 'turtle', 'pet',
    ],
    weight: 11,
  },

  // ---- Services ----
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['home repair', 'اصلاح وصيانه'],
    terms: [
      'صيانة منازل', 'تصليح غسالات', 'تصليح برادات', 'تصليح مكيفات', 'تركيب مكيف',
      'كهربائي منازل', 'سباك', 'تمديدات صحية', 'نجار', 'حداد', 'المنيوم', 'ألمنيوم',
      'فني تكييف', 'صيانة طاقة شمسية', 'تركيب طاقة شمسية',
      'home repair', 'plumber', 'electrician', 'carpenter', 'handyman', 'ac repair', 'maintenance',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['cleaning', 'التنظيف'],
    terms: [
      'تنظيف منازل', 'تنظيف مكاتب', 'شركة تنظيف', 'غسيل سجاد', 'غسيل كنب',
      'جلي بلاط', 'مكافحة حشرات', 'تنظيف خزانات', 'cleaning', 'housekeeping', 'carpet wash',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['transport', 'moving', 'النقل'],
    terms: [
      'نقل اثاث', 'نقل أثاث', 'نقل عفش', 'فك وتركيب عفش', 'شحن بضائع',
      'سيارة نقل', 'نقل بضائع', 'moving', 'furniture moving', 'relocation', 'freight', 'cargo',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['delivery', 'driver', 'توصيل'],
    terms: [
      'توصيل طلبات', 'ديليفري', 'مندوب توصيل', 'سائق خاص', 'توصيل مطار', 'تكسي',
      'توصيل', 'delivery', 'courier', 'driver', 'chauffeur',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['automotive', 'خدمات السيارات'],
    terms: [
      'ميكانيكي', 'كهربائي سيارات', 'فحص كمبيوتر سيارات', 'دهان سيارات', 'حدادة سيارات',
      'غسيل سيارات', 'ونش', 'سطحة', 'تأجير سيارات', 'mechanic', 'auto repair', 'car wash', 'towing',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['construction', 'renovation', 'البناء'],
    terms: [
      'بناء', 'ترميم', 'إكساء', 'اكساء', 'دهان منازل', 'دهان جدران', 'بلاط', 'سيراميك',
      'جبصين', 'ديكور داخلي', 'تعهدات', 'مقاول', 'مهندس معماري',
      'construction', 'renovation', 'contractor', 'painting', 'tiling', 'interior design',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['education', 'tutoring', 'التعليم'],
    terms: [
      'دروس خصوصية', 'دروس خصوصيه', 'تدريس', 'أستاذ', 'استاذ', 'معلم', 'معلمة',
      'دورة', 'دورات', 'كورس', 'تعليم انجليزي', 'تعليم ألماني', 'رياضيات', 'فيزياء',
      'مترجم', 'ترجمة', 'tutoring', 'tutor', 'teacher', 'lessons', 'course', 'training', 'translation',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['it & tech', 'تكنولوجيا المعلومات'],
    terms: [
      'برمجة', 'برمجه', 'مبرمج', 'تصميم مواقع', 'تطبيقات موبايل', 'تصميم جرافيك',
      'تصميم شعار', 'صيانة كمبيوتر', 'فورمات', 'كاميرات مراقبة', 'شبكات', 'سيرفر',
      'programming', 'web development', 'web design', 'graphic design', 'it support', 'cctv', 'software',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['legal', 'القانونيه'],
    terms: [
      'محامي', 'محاماة', 'استشارات قانونية', 'معاملات عقارية', 'تخليص جمركي',
      'ترجمة محلفة', 'lawyer', 'legal', 'attorney', 'consultancy', 'notary',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['accounting', 'finance', 'المحاسبه'],
    terms: [
      'محاسب', 'محاسبة', 'محاسبه', 'تدقيق مالي', 'ضرائب', 'مالية',
      'accountant', 'accounting', 'bookkeeping', 'tax', 'finance',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['beauty', 'الجمال'],
    terms: [
      'حلاق', 'صالون تجميل', 'كوافير', 'مكياج عرائس', 'تنظيف بشرة', 'مساج',
      'ليزر إزالة شعر', 'مانيكير', 'salon', 'barber', 'hairdresser', 'spa', 'massage',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['event', 'wedding', 'الفعاليات'],
    terms: [
      'تصوير أعراس', 'مصور', 'فوتوغراف', 'تنظيم حفلات', 'زفاف', 'عرس', 'دي جي',
      'كوشة', 'ضيافة', 'wedding', 'photographer', 'photography', 'catering', 'event', 'dj',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['health', 'fitness', 'الصحه'],
    terms: [
      'مدرب رياضي', 'تدريب شخصي', 'علاج فيزيائي', 'تمريض منزلي', 'تغذية',
      'personal trainer', 'physiotherapy', 'nursing', 'nutrition', 'health coach',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['childcare', 'elder', 'رعايه الاطفال'],
    terms: [
      'جليسة أطفال', 'جليسة اطفال', 'مربية', 'رعاية مسنين', 'حضانة',
      'babysitter', 'nanny', 'childcare', 'elder care', 'caregiver',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['sales', 'marketing', 'المبيعات'],
    terms: [
      'تسويق الكتروني', 'إدارة صفحات', 'ادارة صفحات', 'سوشيال ميديا', 'اعلانات ممولة',
      'مندوب مبيعات', 'مبيعات', 'marketing', 'social media', 'seo', 'digital marketing', 'sales',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['freelance', 'remote', 'العمل الحر'],
    terms: [
      'عمل عن بعد', 'عمل حر', 'اونلاين', 'فريلانسر', 'كتابة محتوى', 'مونتاج فيديو',
      'freelance', 'remote work', 'video editing', 'copywriting',
    ],
    weight: 11,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['pet services', 'خدمات الحيوانات'],
    terms: [
      'طبيب بيطري', 'بيطري', 'حلاقة كلاب', 'فندقة قطط', 'تدريب كلاب',
      'vet', 'veterinary', 'pet grooming', 'dog training',
    ],
    weight: 12,
  },
  {
    categoryMatchers: ['service', 'الخدمات'],
    subCategoryMatchers: ['jobs', 'وظائف'],
    terms: [
      'مطلوب موظف', 'مطلوب موظفة', 'شاغر', 'فرصة عمل', 'وظيفة', 'وظيفه', 'وظائف',
      'توظيف', 'دوام كامل', 'دوام جزئي', 'job', 'hiring', 'vacancy', 'career', 'employment',
    ],
    weight: 11,
  },
];

const RENT_INTENT_TERMS = [
  'للايجار', 'للإيجار', 'ايجار', 'إيجار', 'اجار', 'أجار', 'استئجار',
  'آجار', 'شهري', 'سنوي', 'for rent', 'to rent', 'rent', 'rental', 'lease', 'monthly',
];

const SALE_INTENT_TERMS = [
  'للبيع', 'بيع', 'تمليك', 'طابو', 'for sale', 'sale', 'buy', 'ownership',
];

const VACATION_INTENT_TERMS = [
  'عطلات', 'يومي', 'سياحي', 'شاليه', 'مصيف', 'فندقي', 'قصيره', 'قصيرة',
  'vacation', 'short-term', 'short term', 'daily', 'holiday', 'chalet', 'airbnb',
];

const STOP_WORDS = new Set([
  'for', 'the', 'and', 'with', 'from', 'in', 'on', 'at', 'of', 'to', 'a', 'an', 'is', 'are',
  'في', 'من', 'على', 'الى', 'إلى', 'عن', 'مع', 'او', 'أو', 'و', 'ال', 'هذا', 'هذه', 'جديد', 'مستعمل',
]);

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Matches a normalized term against normalized text.
 * - Multi-word phrases use substring inclusion (with boundary awareness for short Latin tokens).
 * - Short tokens (<= 3 chars, like `ev`, `tv`, `pc`, `قط`) require word boundaries so they
 *   never false-match inside longer words (e.g., `ev` inside `seven` or `level`).
 */
const containsNormalizedTerm = (haystack: string, rawTerm: string): boolean => {
  const term = normalizeSearchText(rawTerm);
  if (!term) return false;

  const isLatin = /^[a-z0-9.\-/\s]+$/.test(term);
  if (term.length <= 3 || (isLatin && !term.includes(' '))) {
    const pattern = new RegExp(`(?:^|[\\s/.,\\-()\\[\\]])${escapeRegExp(term)}(?:$|[\\s/.,\\-()\\[\\]])`);
    return pattern.test(haystack);
  }

  // Arabic prefix handling (allow leading "ال" / "و" / "ب" / "ل" on single Arabic tokens).
  if (!isLatin && !term.includes(' ') && term.length >= 3) {
    const pattern = new RegExp(`(?:^|[\\s/.,\\-()\\[\\]])(?:و|ف|ب|ل|ال|وال|بال|لل)?${escapeRegExp(term)}(?:$|[\\s/.,\\-()\\[\\]])`);
    return pattern.test(haystack);
  }

  return haystack.includes(term);
};

const normalizedLabel = (item: {name?: string | null; ar_name?: string | null}): string =>
  `${normalizeSearchText(item.name ?? '')} ${normalizeSearchText(item.ar_name ?? '')}`.trim();

const matchesAnyPattern = (label: string, patterns: string[]): boolean =>
  patterns.some(pattern => label.includes(normalizeSearchText(pattern)));

const significantTokens = (text: string): string[] =>
  normalizeSearchText(text)
    .split(/[\s/.,\-()[\]|&+]+/)
    .map(token => token.replace(/^ال/, ''))
    .filter(token => token.length >= 2 && !STOP_WORDS.has(token));

const isPropertyCategory = (category: Category): boolean =>
  matchesAnyPattern(normalizedLabel(category), ['propert', 'real estate', 'عقار']);

const scorePropertyIntentBonus = (
  sub: SubCategory,
  titleNorm: string,
  descNorm: string,
): number => {
  const subLabel = normalizedLabel(sub);
  const combined = `${titleNorm} ${descNorm}`.trim();

  const wantsVacation = VACATION_INTENT_TERMS.some(term => containsNormalizedTerm(combined, term));
  const wantsRent = RENT_INTENT_TERMS.some(term => containsNormalizedTerm(combined, term));
  const wantsSale = SALE_INTENT_TERMS.some(term => containsNormalizedTerm(combined, term));

  const subIsVacation = matchesAnyPattern(subLabel, ['vacation', 'short-term', 'عطلات', 'قصيره']);
  const subIsRent = matchesAnyPattern(subLabel, ['for rent', 'للايجار', 'ايجار']);
  const subIsSale = matchesAnyPattern(subLabel, ['for sale', 'للبيع']);

  let delta = 0;

  if (wantsVacation) {
    if (subIsVacation) delta += 14;
    else if (subIsSale) delta -= 6;
  }

  if (wantsRent && !wantsSale) {
    if (subIsRent) delta += 12;
    else if (subIsSale) delta -= 10;
    else if (!subIsVacation) delta -= 2; // generic "Houses / Villas" without rent/sale
  } else if (wantsSale && !wantsRent) {
    if (subIsSale) delta += 12;
    else if (subIsRent) delta -= 10;
    else if (!subIsVacation) delta -= 2;
  }

  return delta;
};

const confidenceFromScore = (score: number, margin: number): PredictionConfidence => {
  if (score >= 18 || (score >= 12 && margin >= 4)) return 'high';
  if (score >= 8) return 'medium';
  return 'low';
};

/**
 * Predicts the best-matching marketplace categories and subcategories from an
 * offer's title and description using bilingual taxonomy & keyword scoring.
 */
export const predictCategories = (
  options: PredictCategoryOptions,
  categories: readonly Category[],
  subCategoriesByCategoryId: Record<string, SubCategory[]>,
): CategoryPrediction[] => {
  const titleNorm = normalizeSearchText(options.title ?? '');
  const descNorm = normalizeSearchText(options.description ?? '');
  const limit = options.limit ?? 3;

  if (titleNorm.length < 2 && descNorm.length < 3) return [];

  const activeCategories = categories.filter(cat => cat.status !== 0);
  if (!activeCategories.length) return [];

  const titleTokens = significantTokens(titleNorm);
  const descTokens = significantTokens(descNorm);

  const candidates: Array<{
    category: Category;
    subCategory: SubCategory | null;
    score: number;
    matchedTerms: Set<string>;
  }> = [];

  for (const category of activeCategories) {
    const catId = String(category.id);
    const catLabel = normalizedLabel(category);
    const subs = (subCategoriesByCategoryId[catId] ?? []).filter(sub => sub.status !== 0);
    const preferredBoost =
      options.preferredCategoryId && String(options.preferredCategoryId) === catId ? 4 : 0;

    // 1. Score direct category-level signals.
    let categoryBaseScore = preferredBoost;
    const categoryMatched = new Set<string>();

    for (const token of titleTokens) {
      if (catLabel.includes(token) && token.length >= 3) {
        categoryBaseScore += 7;
        categoryMatched.add(token);
      }
    }
    for (const token of descTokens) {
      if (catLabel.includes(token) && token.length >= 3) {
        categoryBaseScore += 2.5;
        categoryMatched.add(token);
      }
    }

    // Category-only keyword rules (no subCategoryMatchers).
    for (const rule of KEYWORD_RULES) {
      if (rule.subCategoryMatchers?.length) continue;
      if (!matchesAnyPattern(catLabel, rule.categoryMatchers)) continue;
      for (const term of rule.terms) {
        if (titleNorm && containsNormalizedTerm(titleNorm, term)) {
          categoryBaseScore += rule.weight * 2.2;
          categoryMatched.add(term);
        } else if (descNorm && containsNormalizedTerm(descNorm, term)) {
          categoryBaseScore += rule.weight;
          categoryMatched.add(term);
        }
      }
    }

    // If the category has no subcategories, evaluate the category itself.
    if (subs.length === 0) {
      if (categoryBaseScore > preferredBoost) {
        candidates.push({
          category,
          subCategory: null,
          score: categoryBaseScore,
          matchedTerms: categoryMatched,
        });
      }
      continue;
    }

    // 2. Score each subcategory inside this category.
    const isProp = isPropertyCategory(category);
    for (const sub of subs) {
      const subLabel = normalizedLabel(sub);
      let subScore = categoryBaseScore;
      const matched = new Set<string>(categoryMatched);
      let directSubSignal = false;

      // Exact/phrase match against subcategory name (EN or AR).
      for (const candidateName of [sub.name, sub.ar_name]) {
        const clean = normalizeSearchText(candidateName ?? '');
        if (clean.length >= 3) {
          if (titleNorm && containsNormalizedTerm(titleNorm, clean)) {
            subScore += 18;
            matched.add(candidateName ?? clean);
            directSubSignal = true;
          } else if (descNorm && containsNormalizedTerm(descNorm, clean)) {
            subScore += 8;
            matched.add(candidateName ?? clean);
            directSubSignal = true;
          }
        }
      }

      // Token overlap against subcategory label.
      const subTokens = significantTokens(subLabel);
      for (const token of titleTokens) {
        if (token.length >= 3 && subTokens.some(st => st === token || st.includes(token) || token.includes(st))) {
          subScore += 8;
          matched.add(token);
          directSubSignal = true;
        }
      }
      for (const token of descTokens) {
        if (token.length >= 3 && subTokens.some(st => st === token || st.includes(token) || token.includes(st))) {
          subScore += 3;
          matched.add(token);
          directSubSignal = true;
        }
      }

      // Lexicon rules targeting this category + subcategory.
      for (const rule of KEYWORD_RULES) {
        if (!rule.subCategoryMatchers?.length) continue;
        if (!matchesAnyPattern(catLabel, rule.categoryMatchers)) continue;
        if (!matchesAnyPattern(subLabel, rule.subCategoryMatchers)) continue;
        if (
          rule.excludeSubCategoryMatchers?.length &&
          matchesAnyPattern(subLabel, rule.excludeSubCategoryMatchers)
        ) {
          continue;
        }

        let ruleHits = 0;
        for (const term of rule.terms) {
          if (titleNorm && containsNormalizedTerm(titleNorm, term)) {
            // Cap repeated hits from one rule so multiple synonyms don't drown out intent.
            const multiplier = ruleHits === 0 ? 2.2 : 0.7;
            subScore += rule.weight * multiplier;
            matched.add(term);
            directSubSignal = true;
            ruleHits += 1;
          } else if (descNorm && containsNormalizedTerm(descNorm, term)) {
            const multiplier = ruleHits === 0 ? 1.0 : 0.35;
            subScore += rule.weight * multiplier;
            matched.add(term);
            directSubSignal = true;
            ruleHits += 1;
          }
        }
      }

      // Property sale vs rent vs short-term intent adjustment.
      if (isProp && (directSubSignal || categoryBaseScore > preferredBoost)) {
        subScore += scorePropertyIntentBonus(sub, titleNorm, descNorm);
      }

      // Single-subcategory categories (e.g. Spare Parts) inherit category score directly.
      if (!directSubSignal && subs.length === 1 && categoryBaseScore > preferredBoost) {
        directSubSignal = true;
      }

      if (directSubSignal && subScore > preferredBoost) {
        candidates.push({
          category,
          subCategory: sub,
          score: subScore,
          matchedTerms: matched,
        });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  // Deduplicate by category+subcategory pair and filter weak noise.
  const unique: typeof candidates = [];
  const seen = new Set<string>();
  for (const item of candidates) {
    if (item.score < 7) continue;
    const key = `${item.category.id}:${item.subCategory?.id ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
    if (unique.length >= limit) break;
  }

  return unique.map((item, idx) => {
    const nextScore = unique[idx + 1]?.score ?? 0;
    const margin = item.score - nextScore;
    return {
      category: item.category,
      subCategory: item.subCategory,
      score: Math.round(item.score * 10) / 10,
      confidence: confidenceFromScore(item.score, margin),
      matchedTerms: Array.from(item.matchedTerms).slice(0, 4),
    };
  });
};

/**
 * Helper to predict the best subcategory specifically inside a single already-chosen
 * category (used when a seller picks a category first and wants subcategory suggestions).
 */
export const predictSubCategoryWithinCategory = (
  options: Omit<PredictCategoryOptions, 'preferredCategoryId'>,
  category: Category | undefined,
  subCategories: readonly SubCategory[],
): CategoryPrediction[] => {
  if (!category || subCategories.length === 0) return [];
  const catId = String(category.id);
  const normalizedSubs = subCategories.map(sub => ({
    ...sub,
    categoryID: subCategoryParentId(sub) || catId,
  }));
  return predictCategories(
    {...options, preferredCategoryId: catId},
    [category],
    {[catId]: normalizedSubs},
  );
};
