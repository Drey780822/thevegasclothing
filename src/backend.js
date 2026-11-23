import { setState } from './store.js';

const config = () => window.TVG_CONFIG || {};
const headers = () => ({ apikey: config().supabaseAnonKey, Authorization: `Bearer ${config().supabaseAnonKey}` });
const request = async (path) => {
  const response = await fetch(`${config().supabaseUrl}/rest/v1/${path}`, { headers: headers() });
  if (!response.ok) throw new Error(`Supabase returned ${response.status}`);
  return response.json();
};

const normalizeProduct = (product) => {
  const variants = product.product_variants?.filter((variant) => variant.is_active) || [];
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    category: product.product_categories?.slug,
    collection: product.collections?.name || 'THEVEGASCLOTHING',
    price: Math.round(product.price_cents / 100),
    depositType: product.deposit_type === 'percentage' ? 'percent' : product.deposit_type,
    depositValue: product.deposit_value,
    sizes: [...new Set(variants.map((variant) => variant.size))],
    colours: [...new Set(variants.map((variant) => variant.colour))],
    materials: product.materials || 'Details to follow',
    productionTime: product.production_time_days ? `${product.production_time_days} business days` : 'To be confirmed',
    stock: product.stock_quantity,
    featured: product.is_featured,
    published: product.is_published,
    tags: product.tags || [],
  };
};

// Public catalogue hydration deliberately uses only published database records.
// Customer data, checkout, uploads and payments use authenticated Edge Functions.
export async function hydratePublicCatalogue() {
  if (!config().supabaseUrl || !config().supabaseAnonKey) return false;
  const query = 'products?select=id,slug,name,materials,production_time_days,price_cents,deposit_type,deposit_value,stock_quantity,is_featured,is_published,tags,product_categories(slug),collections(name),product_variants(size,colour,is_active)&is_published=eq.true&archived_at=is.null&order=created_at.desc';
  try {
    const [products, announcements] = await Promise.all([
      request(query),
      request('announcements?select=message&is_active=eq.true&order=updated_at.desc&limit=1'),
    ]);
    if (products.length) setState((state) => ({ ...state, products: products.map(normalizeProduct), announcement: announcements[0]?.message || state.announcement }));
    return true;
  } catch (error) {
    console.warn('Public catalogue unavailable; using preview data.', error);
    return false;
  }
}
