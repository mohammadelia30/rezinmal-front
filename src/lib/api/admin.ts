import { API_PATHS } from "@/lib/api/config";
import { serverApiFetch } from "@/lib/auth/session";
import {
  orderStatusLabels,
  type AdminCoupon,
  type AdminInvoice,
  type AdminOrder,
  type AdminOrderStatus,
  type AdminProduct,
  type AdminProductDiscount,
  type InvoiceStatus,
} from "@/data/admin";
import { getPrimaryImage } from "@/lib/api/mappers";
import { publicMediaUrl } from "@/lib/format";
import { toDateInput } from "@/lib/tehran-date";
import type { ProductDetail } from "@/lib/api/types";

/**
 * لایهٔ دادهٔ پنل مدیریت.
 *
 * همهٔ فراخوانی‌ها سمت سرور و با توکن کوکی انجام می‌شود؛ اگر بک‌اند پاسخ
 * ندهد، مقدار خالی برمی‌گردد و صفحه حالت خالیِ واقعی نشان می‌دهد
 * (به‌جای دادهٔ نمونه که قبلاً پنل را «دمو» نشان می‌داد).
 */

type ApiOrderItem = {
  id: number;
  quantity?: number;
  price?: number;
  title?: string;
  product_title?: string;
  /** «رنگ: آبی، سایز: بزرگ» — همان چیزی که روی فاکتور چاپی می‌آید */
  variant_specs?: string;
};

type ApiOrder = {
  id: number;
  order_code: string;
  status: string;
  status_display?: string;
  recipient_name?: string;
  recipient_phone?: string;
  province?: string;
  city?: string;
  address_text?: string;
  postal_code?: string;
  subtotal?: number;
  discount_amount?: number;
  shipping_cost?: number;
  shipping_type?: string;
  total_amount?: number;
  paid_at?: string | null;
  created_date?: string;
  items?: ApiOrderItem[];
};

export type ReportOverview = {
  year: number;
  summary: { order_count: number; sales: number };
  monthly_sales: {
    month: number;
    month_name: string;
    order_count: number;
    sales: number;
  }[];
  annual_sales: { year: number; order_count: number; sales: number }[];
};

/** وضعیت‌های بک‌اند را به وضعیت‌های نمایشی فرانت نگاشت می‌کند. */
function mapOrderStatus(status: string): AdminOrderStatus {
  return (status in orderStatusLabels
    ? status
    : "pending_payment") as AdminOrderStatus;
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(value));
  } catch {
    return "—";
  }
}

function toAdminOrder(order: ApiOrder): AdminOrder {
  return {
    id: String(order.id),
    code: order.order_code ?? String(order.id),
    customer: order.recipient_name?.trim() || "—",
    phone: order.recipient_phone ?? "—",
    date: formatDate(order.paid_at ?? order.created_date),
    total: order.total_amount ?? 0,
    status: mapOrderStatus(order.status),
    itemsCount: order.items?.length ?? 0,
  };
}

function toAdminInvoice(order: ApiOrder): AdminInvoice {
  const shippingCost = order.shipping_cost ?? 0;
  // مرجوعی فقط وقتی معنا دارد که پول گرفته شده و بعد سفارش لغو شده
  // باشد. قبلاً هر لغوِ پرداخت‌نشده هم «مرجوعی» می‌شد و ادمین فکر
  // می‌کرد خودش مرجوع زده است.
  const cancelled = mapOrderStatus(order.status) === "cancelled";
  const status: InvoiceStatus = order.paid_at
    ? cancelled
      ? "refunded"
      : "paid"
    : "unpaid";

  return {
    id: String(order.id),
    number: order.order_code ?? String(order.id),
    orderCode: order.order_code ?? String(order.id),
    customer: order.recipient_name?.trim() || "—",
    date: formatDate(order.paid_at ?? order.created_date),
    subtotal: order.subtotal ?? 0,
    discount: order.discount_amount ?? 0,
    shippingCost,
    shippingType: order.shipping_type === "large" ? "large" : "standard",
    total: order.total_amount ?? 0,
    status,
    phone: order.recipient_phone?.trim() ?? "",
    // استان و شهر جدا ذخیره می‌شوند؛ سفارش‌های قدیمی ندارندشان و فقط
    // خود نشانی را نشان می‌دهند، نه ویرگول خالی
    address: [order.province, order.city, order.address_text]
      .map((part) => (part ?? "").trim())
      .filter(Boolean)
      .join("، "),
    postalCode: order.postal_code?.trim() ?? "",
    items: (order.items ?? []).map((item) => ({
      title: item.product_title ?? item.title ?? "—",
      specs: item.variant_specs?.trim() ?? "",
      quantity: item.quantity ?? 0,
      price: item.price ?? 0,
    })),
  };
}

export async function getReportOverview(): Promise<ReportOverview | null> {
  return serverApiFetch<ReportOverview>(API_PATHS.reportsOverview);
}

export async function getAdminOrders(): Promise<AdminOrder[]> {
  const orders = await serverApiFetch<ApiOrder[]>(API_PATHS.orders);
  if (!Array.isArray(orders)) return [];
  return orders.map(toAdminOrder);
}

export async function getAdminInvoices(): Promise<AdminInvoice[]> {
  const orders = await serverApiFetch<ApiOrder[]>(API_PATHS.orders);
  if (!Array.isArray(orders)) return [];
  // صدور فاکتور فقط برای سفارش‌های پرداخت‌شده؛ در انتظار پرداخت و
  // لغوهای بدون پرداخت اینجا نمی‌آیند.
  return orders
    .filter((order) => Boolean(order.paid_at))
    .map(toAdminInvoice);
}

/**
 * سفارش‌های یک مشتری، برای صفحهٔ پروفایلش در پنل.
 *
 * تا امروز فقط «تعداد سفارش» نوشته می‌شد و برای دیدن اینکه چه خریده
 * باید در فهرست فاکتورها دنبال نامش می‌گشتی.
 */
export async function getAdminUserOrders(
  userId: string,
): Promise<AdminInvoice[]> {
  const data = await serverApiFetch<ApiOrder[] | { results?: ApiOrder[] }>(
    API_PATHS.adminUserOrders(userId),
  );
  const orders = Array.isArray(data) ? data : (data?.results ?? []);
  return Array.isArray(orders) ? orders.map(toAdminInvoice) : [];
}

/**
 * فاکتورهای حذف‌شده.
 *
 * بک‌اند این فهرست را صفحه‌بندی هم می‌کند، پس هم آرایهٔ خام و هم
 * پاسخ صفحه‌بندی‌شده را می‌پذیریم.
 */
export async function getTrashedInvoices(): Promise<AdminInvoice[]> {
  const data = await serverApiFetch<ApiOrder[] | { results?: ApiOrder[] }>(
    API_PATHS.ordersTrash,
  );
  const orders = Array.isArray(data) ? data : (data?.results ?? []);
  if (!Array.isArray(orders)) return [];
  return orders
    .filter((order) => Boolean(order.paid_at))
    .map(toAdminInvoice);
}

/**
 * همهٔ محصولات با جزئیاتشان، در یک درخواست.
 *
 * فهرست بک‌اند خودش تصویر، قیمت و نسخه‌ها را می‌دهد؛ قبل از آن برای
 * هر محصول یک درخواست جدا فرستاده می‌شد و باز کردن صفحهٔ محصولات پنل
 * روی صد محصول چند ثانیه طول می‌کشید.
 */
async function listAdminProducts(): Promise<ProductDetail[]> {
  const list = await serverApiFetch<ProductDetail[]>(API_PATHS.products);
  return Array.isArray(list) ? list : [];
}

export async function getAdminProducts(): Promise<AdminProduct[]> {
  const list = await listAdminProducts();

  return list
    .map((detail) => {
      const variant = detail.variants?.[0];
      return {
        id: String(detail.id),
        title: detail.title,
        price: variant?.price ?? 0,
        image: getPrimaryImage(detail.images),
        stock: 0,
        active: detail.is_active !== false,
        sold: 0,
      };
    });
}

type ApiCoupon = {
  id: number;
  title?: string;
  code: string;
  discount_type: string;
  value: number;
  starts_at?: string | null;
  expires_at?: string | null;
  usage_limit?: number | null;
  used_count?: number;
  is_active?: boolean;
};

type ApiCouponAssignment = {
  id: number;
  coupon: number;
  assignment_type: string;
  user?: number | null;
  level?: number | null;
};

export async function getAdminCoupons(): Promise<AdminCoupon[]> {
  const [coupons, assignments] = await Promise.all([
    serverApiFetch<ApiCoupon[]>(API_PATHS.coupons),
    serverApiFetch<ApiCouponAssignment[]>(API_PATHS.couponAssignments),
  ]);
  if (!Array.isArray(coupons)) return [];

  const levels = new Map<number, Set<string>>();
  const users = new Map<number, number>();
  for (const item of Array.isArray(assignments) ? assignments : []) {
    if (item.assignment_type === "level" && item.level) {
      const set = levels.get(item.coupon) ?? new Set<string>();
      set.add(String(item.level));
      levels.set(item.coupon, set);
    } else if (item.assignment_type === "user") {
      users.set(item.coupon, (users.get(item.coupon) ?? 0) + 1);
    }
  }

  return coupons.map((coupon) => ({
    id: String(coupon.id),
    code: coupon.code,
    type: coupon.discount_type === "fixed" ? "fixed" : "percentage",
    value: coupon.value ?? 0,
    usageLimit: coupon.usage_limit ?? null,
    used: coupon.used_count ?? 0,
    startsAt: toDateInput(coupon.starts_at),
    expiresAt: toDateInput(coupon.expires_at),
    active: coupon.is_active !== false,
    levelIds: Array.from(levels.get(coupon.id) ?? []),
    userAssignments: users.get(coupon.id) ?? 0,
  }));
}

type ApiDiscount = {
  id: number;
  discount_type: string;
  value: number;
  product?: number | null;
  category?: number | null;
  starts_at?: string | null;
  expires_at?: string | null;
  is_active?: boolean;
};

export async function getAdminProductDiscounts(
  titles: { products: Map<string, string>; categories: Map<string, string> },
): Promise<AdminProductDiscount[]> {
  const items = await serverApiFetch<ApiDiscount[]>(API_PATHS.discounts);
  if (!Array.isArray(items)) return [];

  return items.map((item) => {
    const targetKind = item.product ? "product" : "category";
    const targetId = String(item.product ?? item.category ?? "");
    return {
      id: String(item.id),
      type: item.discount_type === "fixed" ? "fixed" : "percentage",
      value: item.value ?? 0,
      targetKind,
      targetId,
      targetTitle:
        (targetKind === "product"
          ? titles.products.get(targetId)
          : titles.categories.get(targetId)) ?? "—",
      startsAt: toDateInput(item.starts_at),
      expiresAt: toDateInput(item.expires_at),
      active: item.is_active !== false,
    };
  });
}


// ==========================================================
// کاربران، نقش‌ها و تنظیمات
// ==========================================================

type ApiAdminUser = {
  id: number;
  phone_number: string;
  first_name?: string;
  last_name?: string;
  is_active: boolean;
  is_staff: boolean;
  is_verified?: boolean;
  orders_count?: number;
  total_spent?: number;
  role_ids?: number[];
  created_at?: string;
};

export type AdminUserRow = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  ordersCount: number;
  totalSpent: number;
  isActive: boolean;
  isStaff: boolean;
  roleIds: string[];
  joinedAt: string;
};

export async function getAdminUsers(): Promise<AdminUserRow[]> {
  const users = await serverApiFetch<ApiAdminUser[]>(API_PATHS.adminUsers);
  if (!Array.isArray(users)) return [];

  return users.map((user) => ({
    id: String(user.id),
    firstName: user.first_name ?? "",
    lastName: user.last_name ?? "",
    phone: user.phone_number,
    ordersCount: user.orders_count ?? 0,
    totalSpent: user.total_spent ?? 0,
    isActive: user.is_active,
    isStaff: user.is_staff,
    roleIds: (user.role_ids ?? []).map(String),
    joinedAt: formatDate(user.created_at),
  }));
}

type ApiRole = {
  id: number;
  name: string;
  permissions?: string[];
  users_count?: number;
};

export type AdminRoleRow = {
  id: string;
  name: string;
  permissions: string[];
  usersCount: number;
};

export async function getAdminRoles(): Promise<AdminRoleRow[]> {
  const roles = await serverApiFetch<ApiRole[]>(API_PATHS.adminRoles);
  if (!Array.isArray(roles)) return [];

  return roles.map((role) => ({
    id: String(role.id),
    name: role.name,
    permissions: role.permissions ?? [],
    usersCount: role.users_count ?? 0,
  }));
}

export type SiteSettingsModel = {
  shop_name: string;
  phone: string;
  email: string;
  address: string;
  meta_description: string;
  standard_shipping_cost: number;
  large_shipping_cost: number;
  free_shipping_min: number;
  payment_enabled: boolean;
  maintenance_mode: boolean;
};

export async function getSiteSettings(): Promise<SiteSettingsModel | null> {
  return serverApiFetch<SiteSettingsModel>(API_PATHS.siteSettings);
}


// ==========================================================
// دسته‌بندی، برند و جزئیات محصول (برای فرم‌ها)
// ==========================================================

export type AdminCategoryRow = {
  id: string;
  title: string;
  description: string;
  parentId: string;
  parentTitle: string;
  sortOrder: number;
  isActive: boolean;
  /** تصویر دسته؛ خالی یعنی هنوز آپلود نشده */
  imageUrl: string;
};

type ApiCategory = {
  id: number;
  title: string;
  description?: string;
  image?: string | null;
  parent?: number | null;
  sort_order?: number;
  is_active?: boolean;
};

export async function getAdminCategories(): Promise<AdminCategoryRow[]> {
  const items = await serverApiFetch<ApiCategory[]>(API_PATHS.categories);
  if (!Array.isArray(items)) return [];

  const titleById = new Map(items.map((item) => [item.id, item.title]));

  return items.map((item) => ({
    id: String(item.id),
    title: item.title,
    description: item.description ?? "",
    parentId: item.parent ? String(item.parent) : "",
    parentTitle: item.parent ? (titleById.get(item.parent) ?? "—") : "—",
    sortOrder: item.sort_order ?? 0,
    isActive: item.is_active !== false,
    imageUrl: publicMediaUrl(item.image) ?? "",
  }));
}

export type AdminBrandRow = {
  id: string;
  title: string;
  description: string;
  isActive: boolean;
};

type ApiBrand = {
  id: number;
  title: string;
  description?: string;
  is_active?: boolean;
};

export async function getAdminBrands(): Promise<AdminBrandRow[]> {
  const items = await serverApiFetch<ApiBrand[]>(API_PATHS.brands);
  if (!Array.isArray(items)) return [];

  return items.map((item) => ({
    id: String(item.id),
    title: item.title,
    description: item.description ?? "",
    isActive: item.is_active !== false,
  }));
}

/**
 * یک نسخهٔ محصول: رنگ یا سایزِ مشخص، با قیمت و موجودی خودش.
 *
 * قیمت در بک‌اند روی نسخه است نه روی محصول، پس «رنگ آبی ۱۲۰ هزار و
 * رنگ قرمز ۱۵۰ هزار» یعنی دو نسخه.
 */
export type AdminProductVariant = {
  id: string;
  sku: string;
  barcode: string;
  price: number;
  /** وزن به گرم */
  weight: number | null;
  isDefault: boolean;
  isActive: boolean;
  stock: number;
  minimumStock: number;
  /** رکورد موجودی؛ خالی یعنی هنوز ساخته نشده */
  inventoryId: string;
  /** مثلاً [{ name: "رنگ", value: "آبی", colorHex: "#2A7FFF" }] */
  attributes: { name: string; value: string; colorHex: string }[];
};

/** محصول با تمام فیلدهایی که فرم ویرایش لازم دارد */
export type AdminProductDetail = {
  id: string;
  title: string;
  shortDescription: string;
  description: string;
  brandId: string;
  categoryIds: string[];
  status: string;
  isFeatured: boolean;
  /** برای این کالا هزینهٔ بسته‌بندی گرفته می‌شود */
  shippingEnabled: boolean;
  /** کالای بزرگ‌تر از ۳۰ سانتی‌متر؛ بستهٔ بزرگ می‌گیرد */
  isOverThirtyCm: boolean;
  /** کالای کوچک‌تر از ۳۰ سانتی‌متر؛ بستهٔ استاندارد */
  isUnderThirtyCm: boolean;
  isActive: boolean;
  /** سئو: عنوان و توضیحی که در نتیجهٔ گوگل دیده می‌شود */
  metaTitle: string;
  metaDescription: string;
  /** قیمت نسخهٔ پیش‌فرض؛ برای ستون قیمت در فهرست */
  price: number;
  /** کد کالای نسخهٔ پیش‌فرض؛ برای جست‌وجو در فهرست */
  sku: string;
  /** همهٔ نسخه‌ها، شامل پیش‌فرض؛ قیمت و موجودی این‌جاست */
  variants: AdminProductVariant[];
  images: { id: string; url: string; isPrimary: boolean }[];
};

export async function getAdminProductDetails(): Promise<AdminProductDetail[]> {
  const [details, inventories] = await Promise.all([
    listAdminProducts(),
    getInventories(),
  ]);

  const stockByVariant = new Map(
    inventories.map((item) => [item.variantId, item]),
  );

  return details
    .map((detail) => {
      const variant =
        detail.variants?.find((item) => item.is_default) ?? detail.variants?.[0];
      const brand = detail.brand;
      return {
        id: String(detail.id),
        title: detail.title,
        shortDescription: detail.short_description ?? "",
        description: detail.description ?? "",
        brandId:
          brand && typeof brand === "object" && "id" in brand
            ? String((brand as { id: number }).id)
            : "",
        categoryIds: (detail.categories ?? []).map((item) => String(item.id)),
        status: detail.status == null ? "" : String(detail.status),
        isFeatured: Boolean(detail.is_featured),
        shippingEnabled: Boolean(detail.is_shipping_enabled),
        isOverThirtyCm: Boolean(detail.is_over_30_cm),
        isUnderThirtyCm: Boolean(detail.is_under_30_cm),
        isActive: detail.is_active !== false,
        metaTitle: detail.meta_title ?? "",
        metaDescription: detail.meta_description ?? "",
        price: variant?.price ?? 0,
        sku: variant?.sku ?? "",
        variants: (detail.variants ?? []).map((item) => {
          const stock = stockByVariant.get(String(item.id));
          return {
            id: String(item.id),
            sku: item.sku ?? "",
            barcode: item.barcode ?? "",
            price: item.price ?? 0,
            weight: item.weight ?? null,
            isDefault: Boolean(item.is_default),
            isActive: item.is_active !== false,
            stock: stock?.stock ?? 0,
            minimumStock: stock?.minimum ?? 0,
            inventoryId: stock?.id ?? "",
            attributes: (item.attribute_values ?? []).map((value) => ({
              name: value.attribute ?? "",
              value: value.value,
              colorHex: value.color_hex ?? "",
            })),
          };
        }),
        images: (detail.images ?? []).map((image) => ({
          id: String(image.id),
          url: publicMediaUrl(image.image) ?? "",
          isPrimary: Boolean(image.is_primary),
        })),
      };
    });
}


// ==========================================================
// ویژگی‌ها (رنگ، سایز و ...)
// ==========================================================

type ApiAttribute = {
  id: number;
  title: string;
  values?: { id: number; value: string; color_hex?: string }[];
};

/** یک ویژگی با مقدارهایی که تا الان برایش ثبت شده */
export type AdminAttribute = {
  id: string;
  title: string;
  /** رنگ روی خود مقدار ثبت می‌شود؛ خالی یعنی مقدارِ بی‌رنگ مثل «بزرگ» */
  values: { id: string; value: string; colorHex: string }[];
};

export async function getAdminAttributes(): Promise<AdminAttribute[]> {
  const items = await serverApiFetch<ApiAttribute[]>(API_PATHS.attributes);
  if (!Array.isArray(items)) return [];

  return items.map((item) => ({
    id: String(item.id),
    title: item.title,
    values: (item.values ?? []).map((value) => ({
      id: String(value.id),
      value: value.value,
      colorHex: value.color_hex ?? "",
    })),
  }));
}


// ==========================================================
// صندوق پیام (مشترک بین مشتری و مدیر)
// ==========================================================

type ApiNotification = {
  id: number;
  title: string;
  message: string;
  notification_type?: string;
  is_read: boolean;
  created_at?: string;
};

export type InboxRow = {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
};

export async function getInbox(): Promise<InboxRow[]> {
  const items = await serverApiFetch<ApiNotification[]>(API_PATHS.notifications);
  if (!Array.isArray(items)) return [];

  return items.map((item) => ({
    id: String(item.id),
    title: item.title,
    message: item.message,
    type: item.notification_type ?? "",
    isRead: Boolean(item.is_read),
    createdAt: formatDate(item.created_at),
  }));
}


// ==========================================================
// موجودی انبار
// ==========================================================

type ApiInventory = {
  id: number;
  variant?: number;
  sku?: string;
  product_title?: string;
  stock: number;
  reserved_stock?: number;
  available_stock?: number;
  minimum_stock?: number;
  is_low_stock?: boolean;
};

export type InventoryRow = {
  id: string;
  variantId: string;
  productTitle: string;
  sku: string;
  stock: number;
  reserved: number;
  available: number;
  minimum: number;
  isLow: boolean;
};

export async function getInventories(): Promise<InventoryRow[]> {
  const items = await serverApiFetch<ApiInventory[]>(API_PATHS.inventories);
  if (!Array.isArray(items)) return [];

  return items.map((item) => ({
    id: String(item.id),
    variantId: item.variant ? String(item.variant) : "",
    productTitle: item.product_title ?? "—",
    sku: item.sku ?? "—",
    stock: item.stock ?? 0,
    reserved: item.reserved_stock ?? 0,
    available: item.available_stock ?? 0,
    minimum: item.minimum_stock ?? 0,
    isLow: Boolean(item.is_low_stock),
  }));
}


// ==========================================================
// باشگاه مشتریان
// ==========================================================

export type ClubLevelRow = {
  id: string;
  name: string;
  levelId: string;
  levelType: string;
  priority: number;
  minAmount: number;
  minCount: number;
  isActive: boolean;
  membersCount: number;
};

export async function getClubLevels(): Promise<ClubLevelRow[]> {
  const items = await serverApiFetch<Record<string, unknown>[]>(
    API_PATHS.clubLevels,
  );
  if (!Array.isArray(items)) return [];

  return items.map((item) => ({
    id: String(item.id),
    name: String(item.name ?? ""),
    levelId: String(item.level_id ?? ""),
    levelType: String(item.level_type ?? ""),
    priority: Number(item.priority ?? 0),
    minAmount: Number(item.min_purchase_amount ?? 0),
    minCount: Number(item.min_purchase_count ?? 0),
    isActive: item.is_active !== false,
    membersCount: Number(item.members_count ?? 0),
  }));
}

export type ClubMemberRow = {
  userId: string;
  fullName: string;
  phone: string;
  levelName: string;
  levelType: string;
  byAdmin: boolean;
  since: string;
  totalAmount: number;
  totalCount: number;
};

export async function getClubMembers(): Promise<ClubMemberRow[]> {
  const items = await serverApiFetch<Record<string, unknown>[]>(
    API_PATHS.clubMembers,
  );
  if (!Array.isArray(items)) return [];

  return items.map((item) => {
    const name = `${item.first_name ?? ""} ${item.last_name ?? ""}`.trim();
    return {
      userId: String(item.user_id ?? ""),
      fullName: name || "—",
      phone: String(item.phone_number ?? ""),
      levelName: String(item.level_name ?? "—"),
      levelType: String(item.level_type ?? ""),
      byAdmin: Boolean(item.assigned_by_admin),
      since: formatDate(item.started_at as string | undefined),
      totalAmount: Number(item.total_purchase_amount ?? 0),
      totalCount: Number(item.total_purchase_count ?? 0),
    };
  });
}


/**
 * همهٔ واریانت‌های موجود، برای انتخاب هنگام ثبت موجودی.
 *
 * اندپوینت واریانت‌ها محصولِ هر واریانت را برنمی‌گرداند، پس از جزئیات
 * محصولات ساخته می‌شود تا برچسب قابل فهمی داشته باشیم.
 */
export type VariantOption = {
  id: string;
  label: string;
};

export async function getVariantOptions(): Promise<VariantOption[]> {
  const details = await listAdminProducts();

  const options: VariantOption[] = [];
  for (const detail of details) {
    for (const variant of detail.variants ?? []) {
      options.push({
        id: String(variant.id),
        label: variant.sku
          ? `${detail.title} — ${variant.sku}`
          : detail.title,
      });
    }
  }
  return options;
}


// ==========================================================
// جزئیات کاربر برای پنل
// ==========================================================

export type AdminUserDetail = AdminUserRow & {
  birthDate: string;
  gender: string;
  isCompleted: boolean;
  hasPassword: boolean;
  lastLogin: string;
};

export async function getAdminUser(
  id: string,
): Promise<AdminUserDetail | null> {
  const item = await serverApiFetch<Record<string, unknown>>(
    API_PATHS.adminUser(id),
  );
  if (!item) return null;

  return {
    id: String(item.id),
    firstName: String(item.first_name ?? ""),
    lastName: String(item.last_name ?? ""),
    phone: String(item.phone_number ?? ""),
    ordersCount: Number(item.orders_count ?? 0),
    totalSpent: Number(item.total_spent ?? 0),
    isActive: Boolean(item.is_active),
    isStaff: Boolean(item.is_staff),
    roleIds: ((item.role_ids as number[]) ?? []).map(String),
    joinedAt: formatDate(item.created_at as string | undefined),
    birthDate: item.birth_date
      ? formatDate(item.birth_date as string)
      : "—",
    gender: String(item.gender ?? "") || "—",
    isCompleted: Boolean(item.is_completed),
    hasPassword: Boolean(item.has_password),
    lastLogin: item.last_login
      ? formatDate(item.last_login as string)
      : "—",
  };
}


// ==========================================================
// مقالات
// ==========================================================

type ApiArticle = {
  id: number;
  title: string;
  slug?: string;
  cover?: string | null;
  cover_alt?: string;
  summary?: string;
  content?: string;
  is_published?: boolean;
  published_at?: string | null;
  meta_title?: string;
  meta_description?: string;
};

export type AdminArticleRow = {
  id: string;
  title: string;
  slug: string;
  coverUrl: string;
  coverAlt: string;
  summary: string;
  content: string;
  isPublished: boolean;
  publishedAt: string;
  metaTitle: string;
  metaDescription: string;
};

function toAdminArticle(item: ApiArticle): AdminArticleRow {
  return {
    id: String(item.id),
    title: item.title,
    slug: item.slug ?? "",
    coverUrl: publicMediaUrl(item.cover) ?? "",
    coverAlt: item.cover_alt ?? "",
    summary: item.summary ?? "",
    content: item.content ?? "",
    isPublished: Boolean(item.is_published),
    publishedAt: formatDate(item.published_at),
    metaTitle: item.meta_title ?? "",
    metaDescription: item.meta_description ?? "",
  };
}

/** مقالات برای پنل؛ پیش‌نویس‌ها را هم برمی‌گرداند. */
export async function getAdminArticles(): Promise<AdminArticleRow[]> {
  const items = await serverApiFetch<ApiArticle[]>(API_PATHS.articles);
  if (!Array.isArray(items)) return [];
  return items.map(toAdminArticle);
}

