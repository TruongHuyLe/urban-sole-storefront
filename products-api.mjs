import { MongoClient } from 'mongodb';
import { handleCatalogV1 } from './catalog-v1.mjs';

const client = new MongoClient(
  process.env.CONNECT_DB || 'mongodb://127.0.0.1:27017/urban_sole',
  { serverSelectionTimeoutMS: 3000 },
);
export const db = client.db();
export const products = db.collection('storefront_products');
const projection = Object.fromEntries([
  'id', 'name', 'brand', 'color', 'audience', 'category', 'price', 'originalPrice',
  'image', 'source', 'checked', 'url', 'priceUrl', 'sizeUnit', 'sizes', 'soldOut',
].map((key) => [key, 1]));
projection._id = 0;

export function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

export async function productsApi(url, res) {
  if (url.pathname.startsWith('/api/v1/')) {
    return handleCatalogV1(url, res, { products, sendJson });
  }
  if (!['/api/products', '/api/product'].includes(url.pathname)) {
    return sendJson(res, 404, { message: 'Không tìm thấy API.' });
  }
  try {
    if (url.pathname === '/api/product') {
      const id = url.searchParams.get('id');
      if (!id || !/^[a-z0-9.-]{1,80}$/i.test(id)) {
        return sendJson(res, 400, { message: 'Mã sản phẩm không hợp lệ.' });
      }
      const product = await products.findOne({ _id: id.toLowerCase() }, { projection });
      return product
        ? sendJson(res, 200, product)
        : sendJson(res, 404, { message: 'Không tìm thấy sản phẩm.' });
    }
    const catalog = await products.find({}, { projection }).sort({ _id: 1 }).toArray();
    return sendJson(res, 200, catalog);
  } catch {
    return sendJson(res, 503, { message: 'Chưa tải được danh mục từ MongoDB.' });
  }
}
