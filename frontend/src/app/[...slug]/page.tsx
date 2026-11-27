import { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { fetchCategoryBySlug, fetchLayout, getServerStore } from '@/lib/api/server-store';
import { headers } from 'next/headers';
import { getForwardedHeaders } from '@/lib/api/forwarded-headers';
import { hasActiveFilters, parseAppliedFilters, searchParamsFromRecord } from '@/lib/filters/category-filters';

// Product Imports
import ProductPageClient from '@/components/slug-pages/product/ProductPageClient';
import ProductSeoShell from '@/components/seo/ProductSeoShell';

// Category Imports
import CategoryPageClient from '@/components/slug-pages/category/CategoryPageClient';

// Page Imports
import StaticPageContainer from '@/components/templates/core/StaticPage/Container';
import StaticPageSeoShell from '@/components/seo/StaticPageSeoShell';

// Revalidation
// export const revalidate = 900; // 15 minutes default
export const dynamic = 'force-dynamic'; // Ensure dynamic rendering for multi-tenant support

interface UniversalPageProps {
    params: Promise<{ slug: string[] }>;
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

import { serverCacheGet, serverCacheSet } from '@/lib/server-cache';
import { serializeJsonLd } from '@/lib/json-ld';

async function resolveSlug(storeId: string, slug: string) {
    const cacheKey = `slug:${storeId}:${slug.toLowerCase()}`;

    // 1. Check frontend Redis/Memcached/Memory cache first
    const cached = await serverCacheGet<any>(cacheKey);
    if (cached) {
        if (cached.type === '404') return null;
        return cached;
    }

    try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
        const forwardedHeaders = await getForwardedHeaders();
        const response = await fetch(`${apiUrl}/slug/resolve/${storeId}/${slug}`, {
            next: { revalidate: 60 }, // Keep short fetch cache as fallback
            headers: {
                'Content-Type': 'application/json',
                ...forwardedHeaders,
            }
        });

        if (!response.ok) {
            // Only cache genuine 404s — transient errors (429 rate-limit, 5xx)
            // must NOT poison the slug cache for an hour, as the next request
            // would serve a false 404 to the visitor on the same worker process.
            if (response.status === 404) {
                await serverCacheSet(cacheKey, { type: '404' }, 60 * 60);
            }
            return null;
        }
        
        const data = await response.json();
        const result = data.data;
        
        if (result) {
            // Cache valid route resolutions for 30 days
            await serverCacheSet(cacheKey, result, 30 * 24 * 60 * 60);
            return result;
        } else {
            await serverCacheSet(cacheKey, { type: '404' }, 60 * 60);
            return null;
        }
    } catch (error) {
        console.error('Failed to resolve slug:', error);
        return null;
    }
}

// Reuse existing data fetching functions (copied/adapted from original pages)
// Ideally these should be in a shared lib, but for now defining/importing here or duplicating
// We can use the existing `getProduct` etc from the original pages if they were exported, but they are not (usually local).
// So redefining them or importing `fetchCategoryPageData` etc which ARE exported.

import { fetchCategoryPageData, fetchPageBySlug } from '@/lib/api/server-store';

// Redefine getProduct helper (as it was local in product page)
async function getProduct(storeId: string, slug: string) {
    try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
        const forwardedHeaders = await getForwardedHeaders();
        const response = await fetch(`${apiUrl}/products/slug/${storeId}/${slug}`, {
            next: { revalidate: 120 },
            headers: {
                'Content-Type': 'application/json',
                ...forwardedHeaders,
            },
        });
        if (!response.ok) return null;
        const data = await response.json();
        return data.product || data;
    } catch (err) { return null; }
}

async function getProductLayout(storeId: string, slug: string) {
    try {
        const layout = await fetchLayout(storeId, 'product', slug)
        if (!layout) return null;
        return layout;
    } catch (err) { return null; }
}

async function getProductReviews(productId: string) {
    try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
        const forwardedHeaders = await getForwardedHeaders();
        const response = await fetch(`${apiUrl}/reviews/product/${productId}?limit=10`, {
            next: { revalidate: 60 },
            headers: {
                'Content-Type': 'application/json',
                ...forwardedHeaders,
            },
        });
        if (!response.ok) return null;
        const data = await response.json();
        return {
            stats: data.stats || null,
            reviews: data.reviews || [],
        };
    } catch (err) { return null; }
}

async function getProductShippingDetails(storeId: string, productId: string, country = 'US') {
    try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
        const forwardedHeaders = await getForwardedHeaders();
        const response = await fetch(`${apiUrl}/shipping/calculate-smart`, {
            method: 'POST',
            next: { revalidate: 300 },
            headers: {
                'Content-Type': 'application/json',
                'x-store-id': storeId,
                ...forwardedHeaders,
            },
            body: JSON.stringify({
                storeId,
                country,
                items: [{ productId, quantity: 1 }],
            }),
        });

        if (!response.ok) return null;
        const data = await response.json();
        if (!data?.success || typeof data?.shippingCost !== 'number') return null;

        return {
            country,
            shippingCost: data.shippingCost,
            name: data.name,
            description: data.description,
        };
    } catch (err) {
        return null;
    }
}

export async function generateMetadata({ params, searchParams }: UniversalPageProps): Promise<Metadata> {
    const { slug: slugParts } = await params;
    const slug = slugParts.join('/'); // Reconstruct slug from parts
    const store = await getServerStore();

    if (!store?._id) return { title: 'Not Found' };

    const resolved = await resolveSlug(store._id, slug);
    if (!resolved) return { title: 'Not Found' };

    const headersList = await headers();
    const requestHost = headersList.get('host');
    const domain = requestHost || ((store?.domains && store.domains.length > 0) ? store.domains[0] : 'localhost:3002');

    if (resolved.entityType === 'product') {
        const product = await getProduct(store._id, slug);
        if (!product) return { title: 'Product Not Found' };

        const title = product.seo?.metaTitle || product.name;
        const description = product.seo?.metaDescription || product.shortDescription || product.description?.replace(/<[^>]*>/g, '').substring(0, 160);
        const image = product.seo?.ogImage || product.featuredImage || product.images?.[0];
        const canonical = `https://${domain}/${slug}`; // Flat URL

        return {
            title,
            description,
            keywords: product.seo?.metaKeywords?.join(', '),
            alternates: { canonical },
            openGraph: {
                title: product.seo?.ogTitle || title,
                description: product.seo?.ogDescription || description,
                images: image ? [{ url: image, width: 1200, height: 630, alt: product.name }] : [],
                type: 'website',
                url: canonical,
                siteName: store.name,
            },
            twitter: {
                card: 'summary_large_image',
                title: product.seo?.ogTitle || title,
                description: product.seo?.ogDescription || description,
                images: image ? [image] : [],
            },
            robots: { index: product.isActive, follow: product.isActive },
        };
    } else if (resolved.entityType === 'category') {
        // Only the category record is needed for metadata. Do NOT call
        // `fetchCategoryPageData` here — that re-fetched products + filters +
        // layout and doubled the work of every category request.
        const catData = await fetchCategoryBySlug(store._id, slug);
        if (!catData) return { title: 'Category Not Found' };

        const resolvedSp = await searchParams;
        const filtered = hasActiveFilters(searchParamsFromRecord(resolvedSp));

        return {
            title: catData.seo?.metaTitle || `${catData.title} | ${store.name}`,
            description: catData.seo?.metaDescription || catData.description || `Browse ${catData.title} products`,
            keywords: catData.seo?.metaKeywords?.join(', '),
            alternates: { canonical: `https://${domain}/${slug}` },
            // Filtered permutations are duplicate content — keep them out of the index.
            robots: filtered ? { index: false, follow: true } : { index: true, follow: true },
            openGraph: {
                title: catData.seo?.metaTitle || catData.title,
                description: catData.seo?.metaDescription || catData.description,
                images: catData.image ? [catData.image] : [],
            },
        };
    } else if (resolved.entityType === 'page') {
        const result = await fetchPageBySlug(store._id, slug);
        if (!result || !result.data || !result.data.data) return { title: 'Page Not Found' };
        const page = result.data.data;
        return {
            title: page.seo?.metaTitle || page.title,
            description: page.seo?.metaDescription,
            keywords: page.seo?.metaKeywords,
            openGraph: {
                title: page.seo?.ogTitle || page.seo?.metaTitle || page.title,
                description: page.seo?.ogDescription || page.seo?.metaDescription,
                type: 'website',
                images: page.seo?.ogImage || page.featuredImage ? [page.seo?.ogImage || page.featuredImage] : [],
            },
            alternates: { canonical: page.seo?.canonicalUrl || `https://${domain}/${slug}` },
        };
    }

    return { title: 'Not Found' };
}

export default async function UniversalPage({ params, searchParams }: UniversalPageProps) {
    const { slug: slugParts } = await params;
    const slug = slugParts.join('/');
    const resolvedSearchParams = await searchParams;
    const store = await getServerStore();

    if (!store?._id) notFound();

    // Try to resolve slug
    const resolved = await resolveSlug(store._id, slug);

    if (!resolved) {
        // Fallback: Check if it's a legacy URL structure (e.g. valid prefixed URL but user somehow landed on [...slug]?)
        // But [...slug] captures everything. 
        // If resolution fails, it's 404.
        notFound();
    }

    // --- REDIRECT ---
    // Check if this is a redirection before rendering entities
    if (resolved.type === 'redirect') {
        const destination = resolved.destination_url;
        // Use 308 (Permanent Redirect) for SEO link equity and GSC validation
        permanentRedirect(destination);
        return; // TypeScript safety, though permanentRedirect() never returns
    }

    // --- PRODUCT ---
    if (resolved.entityType === 'product') {
        const [product, layout] = await Promise.all([
            getProduct(store._id, slug),
            getProductLayout(store._id, slug),
        ]);

        if (!product) notFound();

        const reviewsData = await getProductReviews(product._id);
        if (reviewsData?.stats) {
            product.averageRating = reviewsData.stats.averageRating;
            product.reviewCount = reviewsData.stats.totalReviews;
        }

        const shippingDetails = product.type !== 'digital'
            ? await getProductShippingDetails(store._id, product._id, 'US')
            : null;

        // Schema.org JSON-LD
        const domain = (store?.domains && store.domains.length > 0) ? store.domains[0] : 'localhost:3002';
        const productUrl = `https://${domain}/${slug}`;
        const condition = 'new';
        const conditionMap: Record<string, string> = {
            new: 'https://schema.org/NewCondition',
            refurbished: 'https://schema.org/RefurbishedCondition',
            used: 'https://schema.org/UsedCondition',
        };
        const availabilityMap: Record<string, string> = {
            in_stock: 'https://schema.org/InStock',
            out_of_stock: 'https://schema.org/OutOfStock',
            on_backorder: 'https://schema.org/BackOrder',
            made_to_order: 'https://schema.org/PreOrder',
            low_stock: 'https://schema.org/LimitedAvailability',
        };
        const priceValidUntil = product.salePriceEndDate
            ? new Date(product.salePriceEndDate).toISOString().split('T')[0]
            : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        const offerShippingDetails = shippingDetails
            ? {
                '@type': 'OfferShippingDetails',
                shippingDestination: {
                    '@type': 'DefinedRegion',
                    addressCountry: shippingDetails.country,
                },
                shippingRate: {
                    '@type': 'MonetaryAmount',
                    value: shippingDetails.shippingCost,
                    currency: store.currency || 'USD',
                },
                name: shippingDetails.name,
                description: shippingDetails.description,
            }
            : undefined;
        const aggregateRating = (typeof product.averageRating === 'number' && (product.reviewCount || 0) > 0)
            ? {
                '@type': 'AggregateRating',
                ratingValue: Number(product.averageRating.toFixed(1)),
                reviewCount: product.reviewCount,
            }
            : undefined;
        const jsonLd: any = {
            '@context': 'https://schema.org',
            '@type': 'Product',
            '@id': `${productUrl}#product`,
            url: productUrl,
            name: product.name,
            description: product.shortDescription || product.description?.replace(/<[^>]*>/g, '').substring(0, 500),
            image: product.images,
            sku: product.sku,
            brand: { '@type': 'Brand', name: product.brand ? (typeof product.brand === 'object' ? product.brand.name : product.brand) : store.name },
            offers: {
                '@type': 'Offer',
                priceCurrency: store.currency || 'USD',
                price: product.isOnSale && product.salePrice ? product.salePrice : product.price,
                priceValidUntil,
                itemCondition: conditionMap[condition] || 'https://schema.org/NewCondition',
                availability: availabilityMap[product.stockStatus] || 'https://schema.org/OutOfStock',
                shippingDetails: offerShippingDetails,
                seller: { '@type': 'Organization', name: store.name },
            },
            aggregateRating,
        };

        if (product.specifications && product.specifications.length > 0) {
            jsonLd.additionalProperty = product.specifications.map((spec: any) => {
                const name = (spec.attributeId && typeof spec.attributeId === 'object')
                    ? spec.attributeId.name
                    : (spec.name || 'Attribute');
                return {
                    '@type': 'PropertyValue',
                    name,
                    value: String(spec.value),
                };
            });
        }

        if (product.videos && product.videos.length > 0) {
            const videoObjects = product.videos.map((vid: any) => ({
                '@type': 'VideoObject',
                'name': vid.title || `${product.name} Video`,
                'description': product.shortDescription || product.description?.replace(/<[^>]*>/g, '').substring(0, 150) || `${product.name} video demonstration`,
                'thumbnailUrl': vid.thumbnail || product.featuredImage || product.images?.[0] || '',
                'contentUrl': vid.url,
                'embedUrl': vid.url,
                'uploadDate': product.createdAt ? new Date(product.createdAt).toISOString() : new Date().toISOString()
            }));
            jsonLd.subjectOf = videoObjects;
            jsonLd.video = videoObjects;
        }

        if (reviewsData?.reviews && reviewsData.reviews.length > 0) {
            jsonLd.review = reviewsData.reviews.map((rev: any) => ({
                '@type': 'Review',
                'reviewRating': {
                    '@type': 'Rating',
                    'ratingValue': rev.rating,
                    'bestRating': '5',
                },
                'author': {
                    '@type': 'Person',
                    'name': rev.isGuestReview ? rev.guestName : `${rev.customerId?.firstName || ''} ${rev.customerId?.lastName || ''}`.trim() || 'Anonymous',
                },
                'datePublished': new Date(rev.createdAt).toISOString().split('T')[0],
                'reviewBody': rev.content,
                'name': rev.title || 'Product Review',
            }));
        }

        return (
            <>
                <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
                <ProductSeoShell product={product} store={store} />
                <ProductPageClient product={product} layout={layout} initialReviews={reviewsData} />
            </>
        );
    }

    // --- CATEGORY ---
    if (resolved.entityType === 'category') {
        const pageParam = typeof resolvedSearchParams.page === 'string'
            ? parseInt(resolvedSearchParams.page, 10)
            : 1;
        const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
        const sort = typeof resolvedSearchParams.sort === 'string'
            ? resolvedSearchParams.sort
            : store?.theme?.category?.sorting?.defaultSort || 'featured';

        const categoryParams = searchParamsFromRecord(
            resolvedSearchParams as Record<string, string | string[] | undefined>
        );
        const appliedFilters = parseAppliedFilters(categoryParams);

        const { category, products, filters, layout, pagination } = await fetchCategoryPageData(
            store._id,
            slug, // Slug is now passed directly (flat)
            { page, sort, appliedFilters }
        );

        if (!category) notFound();

        return (
            <CategoryPageClient
                category={category}
                initialProducts={products}
                initialFilters={filters}
                initialLayout={layout}
                initialPagination={pagination}
                initialAppliedFilters={appliedFilters}
                initialQueryString={categoryParams.toString()}
            />
        );
    }

    // --- PAGE ---
    if (resolved.entityType === 'page') {
        const result = await fetchPageBySlug(store._id, slug);
        if (!result || !result.data || !result.data.data) notFound();

        const page = result.data.data;
        const layout = result.layout;

        return (
            <>
                <StaticPageSeoShell page={page} storeName={store.name} />
                <StaticPageContainer page={page} initialLayout={layout} />
            </>
        );
    }

    return notFound();
}
