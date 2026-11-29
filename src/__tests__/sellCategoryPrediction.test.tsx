// @vitest-environment jsdom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {I18nextProvider} from 'react-i18next';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import i18n, {changeLanguage, initI18n} from '@/lib/i18n';
import {
  predictCategories,
  predictSubCategoryWithinCategory,
} from '@/lib/categoryPredictor';
import {STEP, validateListingStep} from '@/lib/listingForm';
import SellPage from '@/pages/SellPage';
import type {Category, SubCategory} from '@/types';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

const CATEGORIES: Category[] = [
  {id: 'cat-prop', name: 'Property', ar_name: 'عقارات', image: null, status: 1},
  {id: 'cat-veh', name: 'Vehicle', ar_name: 'السيارات', image: null, status: 1},
  {id: 'cat-elec', name: 'Electronics', ar_name: 'إلكترونيات', image: null, status: 1},
  {id: 'cat-used', name: 'New & Used', ar_name: 'جديد و مستعمل', image: null, status: 1},
  {id: 'cat-pets', name: 'Pets', ar_name: 'الحيوانات', image: null, status: 1},
  {id: 'cat-serv', name: 'Services', ar_name: 'الخدمات', image: null, status: 1},
  {id: 'cat-parts', name: 'Spare Parts', ar_name: 'قطع الغيار', image: null, status: 1},
];

const SUB_BY_CAT: Record<string, SubCategory[]> = {
  'cat-prop': [
    {id: 'sub-apt-sale', categoryID: 'cat-prop', name: 'Apartments for sale', ar_name: 'شقق للبيع', image: null, status: 1},
    {id: 'sub-apt-rent', categoryID: 'cat-prop', name: 'Apartments for rent', ar_name: 'شقق للإيجار', image: null, status: 1},
    {id: 'sub-villa-sale', categoryID: 'cat-prop', name: 'Houses / Villas for sale', ar_name: 'منازل / فلل للبيع', image: null, status: 1},
    {id: 'sub-villa-rent', categoryID: 'cat-prop', name: 'Houses / Villas for rent', ar_name: 'منازل / فلل للإيجار', image: null, status: 1},
    {id: 'sub-land-sale', categoryID: 'cat-prop', name: 'Land for sale', ar_name: 'أراضي للبيع', image: null, status: 1},
    {id: 'sub-vacation', categoryID: 'cat-prop', name: 'Vacation / Short-term Rentals', ar_name: 'إيجارات العطلات / قصيرة الأجل', image: null, status: 1},
  ],
  'cat-veh': [
    {id: 'sub-cars', categoryID: 'cat-veh', name: 'Cars', ar_name: 'سيارات', image: null, status: 1},
    {id: 'sub-suv', categoryID: 'cat-veh', name: 'SUVs & Crossovers', ar_name: 'سيارات الدفع الرباعي والكروس أوفر', image: null, status: 1},
    {id: 'sub-ev', categoryID: 'cat-veh', name: 'Electric Vehicles (EVs)', ar_name: 'المركبات الكهربائية', image: null, status: 1},
    {id: 'sub-moto', categoryID: 'cat-veh', name: 'Motorcycles / Scooters', ar_name: 'الدراجات النارية / السكوتر', image: null, status: 1},
    {id: 'sub-pickup', categoryID: 'cat-veh', name: 'Pickup Trucks', ar_name: 'شاحنات صغيرة', image: null, status: 1},
  ],
  'cat-elec': [
    {id: 'sub-phones', categoryID: 'cat-elec', name: 'Phones', ar_name: 'تلفونات', image: null, status: 1},
    {id: 'sub-laptops', categoryID: 'cat-elec', name: 'Laptops', ar_name: 'لابتوبات', image: null, status: 1},
    {id: 'sub-tablets', categoryID: 'cat-elec', name: 'Tablets', ar_name: 'تابلت', image: null, status: 1},
    {id: 'sub-tv', categoryID: 'cat-elec', name: 'Televisions', ar_name: 'أجهزة التلفاز', image: null, status: 1},
  ],
  'cat-used': [
    {id: 'sub-sofa', categoryID: 'cat-used', name: 'Sofas & Chairs', ar_name: 'الأرائك والكراسي', image: null, status: 1},
    {id: 'sub-tools', categoryID: 'cat-used', name: 'Tools & Equipment', ar_name: 'الأدوات والمعدات', image: null, status: 1},
  ],
  'cat-pets': [
    {id: 'sub-pet', categoryID: 'cat-pets', name: 'Pet', ar_name: 'حيوانات اليفة', image: null, status: 1},
    {id: 'sub-birds', categoryID: 'cat-pets', name: 'Birds', ar_name: 'طيور', image: null, status: 1},
  ],
  'cat-serv': [
    {id: 'sub-moving', categoryID: 'cat-serv', name: 'Transport & Moving', ar_name: 'النقل والتحرك', image: null, status: 1},
    {id: 'sub-edu', categoryID: 'cat-serv', name: 'Education & Tutoring', ar_name: 'التعليم والدروس الخصوصية', image: null, status: 1},
  ],
  'cat-parts': [
    {id: 'sub-parts-only', categoryID: 'cat-parts', name: 'Spare Parts & Accessories', ar_name: 'قطع غيار واكسسوارات', image: null, status: 1},
  ],
};

// Simulate subCategoriesByCategory returning empty while viewSubCategories has full data
// (proving SellPage falls back immediately and never leaves subcategories blank).
const mockSubCategoriesState = {
  subCategories: [] as SubCategory[],
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
};

vi.mock('@/lib/auth/AuthContext', () => ({
  useAuth: () => ({
    user: {id: 'seller-1', name: 'Test Seller', email: 'seller@example.com', role: 2},
    isAuthenticated: true,
    isSeller: true,
    becomeSeller: vi.fn(),
  }),
}));

vi.mock('@/hooks/useCategories', () => ({
  useCategories: () => ({
    categories: CATEGORIES,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useSubCategories: () => mockSubCategoriesState,
  useAllSubCategories: () => ({
    subCategories: Object.values(SUB_BY_CAT).flat(),
    byCategoryId: SUB_BY_CAT,
    isLoading: false,
    isError: false,
  }),
}));

vi.mock('@/components/ui/ToastProvider', () => ({
  useToast: () => ({show: vi.fn()}),
}));

vi.mock('@/lib/api/products', () => ({
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  deleteProductImage: vi.fn(),
  fetchProduct: vi.fn(),
}));

const setInputValue = (input: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', {bubbles: true}));
  input.dispatchEvent(new Event('change', {bubbles: true}));
};

describe('predictCategories & predictSubCategoryWithinCategory (pure logic)', () => {
  it('distinguishes property for sale vs for rent vs vacation in Arabic and English', () => {
    const arRent = predictCategories(
      {title: 'شقة 3 غرف مفروشة للإيجار في دمشق'},
      CATEGORIES,
      SUB_BY_CAT,
    );
    expect(arRent[0]?.category.id).toBe('cat-prop');
    expect(arRent[0]?.subCategory?.id).toBe('sub-apt-rent');

    const arSale = predictCategories(
      {title: 'شقة سوبر ديلوكس طابو أخضر للبيع'},
      CATEGORIES,
      SUB_BY_CAT,
    );
    expect(arSale[0]?.category.id).toBe('cat-prop');
    expect(arSale[0]?.subCategory?.id).toBe('sub-apt-sale');

    const enVillaRent = predictCategories(
      {title: 'Luxury 4-bedroom villa for rent with garden'},
      CATEGORIES,
      SUB_BY_CAT,
    );
    expect(enVillaRent[0]?.category.id).toBe('cat-prop');
    expect(enVillaRent[0]?.subCategory?.id).toBe('sub-villa-rent');

    const chalet = predictCategories(
      {title: 'شاليه مع مسبح إيجار يومي عطلات'},
      CATEGORIES,
      SUB_BY_CAT,
    );
    expect(chalet[0]?.category.id).toBe('cat-prop');
    expect(chalet[0]?.subCategory?.id).toBe('sub-vacation');
  });

  it('predicts specific vehicle subcategories (SUV, EV, motorcycle, pickup, sedan)', () => {
    const suv = predictCategories({title: 'كيا سبورتاج 2020 دفع رباعي'}, CATEGORIES, SUB_BY_CAT);
    expect(suv[0]?.category.id).toBe('cat-veh');
    expect(suv[0]?.subCategory?.id).toBe('sub-suv');

    const ev = predictCategories({title: 'Tesla Model 3 electric car 2023'}, CATEGORIES, SUB_BY_CAT);
    expect(ev[0]?.category.id).toBe('cat-veh');
    expect(ev[0]?.subCategory?.id).toBe('sub-ev');

    const moto = predictCategories({title: 'موتور ياماها نظيف جداً'}, CATEGORIES, SUB_BY_CAT);
    expect(moto[0]?.category.id).toBe('cat-veh');
    expect(moto[0]?.subCategory?.id).toBe('sub-moto');

    const pickup = predictCategories({title: 'Toyota Hilux pickup 4x4'}, CATEGORIES, SUB_BY_CAT);
    expect(pickup[0]?.category.id).toBe('cat-veh');
    expect(pickup[0]?.subCategory?.id).toBe('sub-pickup');
  });

  it('predicts electronics, furniture, pets, services, and spare parts', () => {
    expect(
      predictCategories({title: 'iPhone 15 Pro Max 256GB'}, CATEGORIES, SUB_BY_CAT)[0]?.subCategory
        ?.id,
    ).toBe('sub-phones');

    expect(
      predictCategories({title: 'لابتوب ماك بوك برو M2'}, CATEGORIES, SUB_BY_CAT)[0]?.subCategory
        ?.id,
    ).toBe('sub-laptops');

    expect(
      predictCategories({title: 'طقم كنب صالون تركي بحالة ممتازة'}, CATEGORIES, SUB_BY_CAT)[0]
        ?.subCategory?.id,
    ).toBe('sub-sofa');

    expect(
      predictCategories({title: 'قطة شيرازي صغيرة بيضاء'}, CATEGORIES, SUB_BY_CAT)[0]?.subCategory
        ?.id,
    ).toBe('sub-pet');

    expect(
      predictCategories({title: 'خدمة نقل عفش وأثاث مع فك وتركيب'}, CATEGORIES, SUB_BY_CAT)[0]
        ?.subCategory?.id,
    ).toBe('sub-moving');

    expect(
      predictCategories({title: 'قطع غيار رادياتير وفرامل سيارة'}, CATEGORIES, SUB_BY_CAT)[0]
        ?.subCategory?.id,
    ).toBe('sub-parts-only');
  });

  it('predicts subcategories within a manually selected category and ignores noise', () => {
    const within = predictSubCategoryWithinCategory(
      {title: 'دروس خصوصية رياضيات ولغة انجليزية'},
      CATEGORIES.find(c => c.id === 'cat-serv'),
      SUB_BY_CAT['cat-serv'],
    );
    expect(within[0]?.subCategory?.id).toBe('sub-edu');

    expect(predictCategories({title: 'xyzqwe'}, CATEGORIES, SUB_BY_CAT)).toEqual([]);
    expect(predictCategories({title: ''}, CATEGORIES, SUB_BY_CAT)).toEqual([]);
  });
});

describe('validateListingStep subcategory loading guard', () => {
  it('blocks advancing from Step 1 while subcategories are still loading', () => {
    const errors = validateListingStep(STEP.CATEGORY, {
      form: {
        categoryID: 'cat-prop',
        subCategoryID: '',
        name: '',
        description: '',
        price: '',
        currency: 'USD',
        condition: '',
        negotiable: false,
        contactInfo: '',
        location: '',
        lat: '',
        long: '',
        customFields: {},
      },
      imageCount: 0,
      hasSubCategories: false,
      subCategoriesLoading: true,
      categoryFields: [],
    });
    expect(errors.subCategoryID?.key).toBe('sell.error.subCategory');
  });
});

describe('SellPage category selection fix & prediction UX', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(async () => {
    await initI18n();
  });

  beforeEach(async () => {
    await changeLanguage('en');
    window.localStorage.clear();
    mockSubCategoriesState.subCategories = [];
    mockSubCategoriesState.isLoading = false;
    mockSubCategoriesState.isError = false;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    window.localStorage.clear();
  });

  const renderSell = async () => {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={i18n}>
            <MemoryRouter initialEntries={['/sell']}>
              <SellPage />
            </MemoryRouter>
          </I18nextProvider>
        </QueryClientProvider>,
      );
    });
  };

  it('renders subcategories immediately from allSubCategories fallback and blocks skipping subcategory', async () => {
    await renderSell();

    // Tap Property tab (even though per-category hook returned [])
    const propTab = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
      btn => btn.textContent?.includes('Property'),
    )!;
    await act(async () => {
      propTab.click();
    });

    // Subcategory buttons must be rendered immediately!
    const subBtns = Array.from(container.querySelectorAll<HTMLButtonElement>('.subcat-item'));
    expect(subBtns.length).toBeGreaterThan(0);
    expect(subBtns.some(btn => btn.textContent?.includes('Apartments for sale'))).toBe(true);

    // Clicking Next before selecting a subcategory must show error and stay on Step 1
    const nextBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('.sell-actions button')).find(
      btn => btn.textContent?.includes('Continue') || btn.textContent?.includes('Next'),
    )!;
    await act(async () => {
      nextBtn.click();
    });
    expect(container.querySelector('.field__error')?.textContent).toContain('Choose a subcategory');

    // Selecting a subcategory selects it and clicking it again keeps it selected (no accidental deselect)
    const aptRentBtn = subBtns.find(btn => btn.textContent?.includes('Apartments for rent'))!;
    await act(async () => {
      aptRentBtn.click();
    });
    expect(aptRentBtn.getAttribute('aria-pressed')).toBe('true');

    await act(async () => {
      aptRentBtn.click();
    });
    expect(aptRentBtn.getAttribute('aria-pressed')).toBe('true');

    // Now clicking Next advances to Step 2 (Photos dropzone appears)
    await act(async () => {
      nextBtn.click();
    });
    expect(container.querySelector('.dropzone')).not.toBeNull();
  });

  it('auto-predicts category & subcategory from title and lets the user override cleanly', async () => {
    await renderSell();

    const quickInput = container.querySelector<HTMLInputElement>('#sell-quick-title')!;
    await act(async () => {
      setInputValue(quickInput, 'شقة 3 غرف للإيجار في دمشق');
    });

    // Prediction card appears and auto-selects Property › Apartments for rent
    const predictionCard = container.querySelector('.sell-prediction-card');
    expect(predictionCard).not.toBeNull();
    expect(predictionCard?.textContent).toContain('Property');
    expect(predictionCard?.textContent).toContain('Apartments for rent');

    const activeSub = container.querySelector<HTMLButtonElement>('.subcat-item--active');
    expect(activeSub?.textContent).toContain('Apartments for rent');

    // User overrides subcategory to "Houses / Villas for rent"
    const villaRentBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('.subcat-item')).find(
      btn => btn.textContent?.includes('Houses / Villas for rent'),
    )!;
    await act(async () => {
      villaRentBtn.click();
    });

    expect(villaRentBtn.getAttribute('aria-pressed')).toBe('true');

    // Typing more text does NOT overwrite the user's manual override!
    await act(async () => {
      setInputValue(quickInput, 'شقة 3 غرف للإيجار في دمشق قرب ساحة الأمويين');
    });
    expect(villaRentBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('auto-selects sole subcategory when a category only has one subcategory', async () => {
    await renderSell();

    const partsTab = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
      btn => btn.textContent?.includes('Spare Parts'),
    )!;
    await act(async () => {
      partsTab.click();
    });

    const activeSub = container.querySelector<HTMLButtonElement>('.subcat-item--active');
    expect(activeSub?.textContent).toContain('Spare Parts & Accessories');
  });
});
