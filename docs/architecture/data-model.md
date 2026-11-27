# Data model (MongoDB)

Primary database is MongoDB via Mongoose (`backend/src/models/`). PostgreSQL stores only logs and is **not** part of this model.

## Tenancy rules

| Scope | Models |
| --- | --- |
| **Tenant-scoped** — must always filter by `storeId` | Product, Category, ProductOption, Attribute, Brand, BrandShowcase, Sale, Coupon, Cart, Order, OrderAccounting, ReturnRequest, ShippingRule, Review, SlugRegistry, Redirection, Page, Menu, Layout, HeaderLayout, FooterLayout, Theme, Banner, BannerSlider, HeroBanner, HeroSlider, ContentCard(+Category), BlogPost, BlogCategory, Testimonial, Form, FormSubmission, NewsletterSubscriber, NotificationTemplate, NotificationQueue, PaymentGatewayConfig, POSSession, POSHeldOrder, UserInterest, ChatHistory, ApiKey |
| **Global / shared** | `Store`, `Customer`, `Currency`, `Geo`, `Setting`, `Notification`, `File`, `TaxRate` |
| **Special** | `User` (admins) has `storeIds: ObjectId[]` — access is granted across listed stores |

> `Customer` is global (one account across stores). `User` is the admin/POS operator model with roles `admin | store_admin | super_admin | pos_user`.

## Collection groups

### Platform
| Model | Purpose | Key fields |
| --- | --- | --- |
| `Store` | Tenant root | `slug`, `domains[]`, `isActive`, `settings` (theme, currency, checkout, reviews, price visibility) |
| `User` | Admin/POS operators | `email`, `role`, `storeIds[]` |
| `ApiKey` | API access | tenant-scoped |
| `Setting` | Global key/value settings | `key`, `value` |
| `Currency` | Currencies + rates | global |
| `TaxRate` | Tax classes | global |
| `Geo`, `GeoGroup` | Country/state/city shipping limits | `Geo` global, `GeoGroup` tenant |

### Catalog
| Model | Purpose | Notes |
| --- | --- | --- |
| `Category` | Hierarchical categories | `storeId`, parent/children, slug |
| `Product` | Simple/variable/digital products | `storeId`, `slug`, `price`, `variants[]`, `categoryIds[]`, `seo`, `geoLimit`, `images` |
| `ProductOption` | Variant options (color, size, …) | replaces legacy `Attribute` |
| `Attribute` | Specifications / legacy attributes | used by `specifications` |
| `Brand` | Brands | |
| `BrandShowcase` | Brand presentation blocks | |
| `Sale` | Promotions/discounts | |
| `ShippingRule` | Shipping configuration | |
| `Review` | Product reviews | |

Index highlights: `Product` has a unique `{ storeId, slug }`, plus store/category/active/sort indexes and a text index on `name/description/tags/brand`. `SlugRegistry` has unique `{ storeId, slug }`.

### Commerce
| Model | Purpose | Notes |
| --- | --- | --- |
| `Cart` | Guest/user cart | `storeId`, `sessionId` or `userId`, TTL index on `expiresAt` |
| `Order` | Orders | `storeId`, `orderNumber`, `customerId`, `items[]`, `status`, `paymentStatus`, totals, returns |
| `OrderAccounting` | Accounting ledger entries | |
| `ReturnRequest` | Returns/exchanges | `storeId`, `orderId`, `customerId`, status history, refunds |
| `Coupon` | Discount codes | `{ storeId, code }` |
| `PaymentGatewayConfig` | Per-store gateway config | |
| `POSSession` | POS shift/session | |
| `POSHeldOrder` | Suspended POS carts | |
| `File` | Uploaded file metadata | global |

Order statuses: `pending, processing, shipped, delivered, cancelled, refunded, return_requested, exchange_requested, returned, partially_returned`.
Payment statuses: `pending, paid, failed, refunded, partially_refunded`.

### CMS / layout
`Theme`, `Menu`, `Layout`, `HeaderLayout`, `FooterLayout`, `Page`, `BlogCategory`, `BlogPost`, `Banner`, `BannerSlider`, `HeroBanner`, `HeroSlider`, `ContentCard`, `ContentCardCategory`, `Testimonial`, `Form`, `FormSubmission`, `NewsletterSubscriber`, `Redirection`, `SlugRegistry`.

Slug resolution is centralized: `{ storeId, slug } → { entityType, entityId }` for `product | category | page | brand`, used by the storefront `[...slug]` route.

### Customers & engagement
`Customer` (global; bcrypt password, email verification/reset tokens), `Review`, `UserInterest` (personalization/recommendations), `ChatHistory` (AI assistant), `Notification`, `NotificationTemplate`, `NotificationQueue`.

## Relationships (simplified)

```mermaid
erDiagram
  STORE ||--o{ PRODUCT : owns
  STORE ||--o{ CATEGORY : owns
  STORE ||--o{ ORDER : owns
  STORE ||--o{ PAGE : owns
  STORE ||--o{ THEME : owns
  CATEGORY }o--o{ PRODUCT : contains
  PRODUCT ||--o{ PRODUCT_OPTION : uses
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--o{ RETURN_REQUEST : may_have
  STORE ||--o{ SLUG_REGISTRY : resolves
  STORE ||--o{ PAYMENT_GATEWAY_CONFIG : configures
```

- References are `ObjectId` (or arrays of them). There are no DB-level foreign keys — integrity is enforced in controllers/services.
- `Customer` is intentionally not nested under `Store`; orders/carts carry `storeId` for isolation.

## Invariants

1. Every tenant document has `storeId: ObjectId ref Store, required, indexed`.
2. Slugs are unique **per store** (`SlugRegistry`, `Product`).
3. Cart rows auto-expire via TTL; do not rely on `Cart` for history.
4. Never join across stores without an explicit `storeId` filter.
5. Pricing shown to clients is precomputed by the backend (`pricing` object); don't recompute totals client-side beyond display.
