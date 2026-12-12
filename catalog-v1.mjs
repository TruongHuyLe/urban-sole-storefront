const productIdPattern = /^[a-z0-9.-]{1,80}$/i;
const encodedCursorPattern = /^[A-Za-z0-9_-]{2,107}$/;
const detailPrefix = '/api/v1/products/';
const textFilters = { brand: 80, category: 80, audience: 80, size: 20, q: 120 };
const numericFilters = new Set(['limit', 'minPrice', 'maxPrice']);
const publicFields = [
  'name', 'brand', 'color', 'category', 'audience', 'price', 'originalPrice', 'image',
  'sizes', 'sizeUnit', 'soldOut',
];
const projection = Object.fromEntries(publicFields.map(field => [field, 1]));

function catalogProduct(row) {
  const { _id: id, ...fields } = row;
  return { id, sizes: [], sizeUnit: null, ...fields, soldOut: fields.soldOut === true };
}

function encodeCursor(id) {
  return Buffer.from(id, 'utf8').toString('base64url');
}

function decodeCursor(value) {
  if (!encodedCursorPattern.test(value)) throw new Error('Con trỏ phân trang không hợp lệ.');
  const id = Buffer.from(value, 'base64url').toString('utf8');
  if (!productIdPattern.test(id) || encodeCursor(id) !== value) {
    throw new Error('Con trỏ phân trang không hợp lệ.');
  }
  return id;
}

function parseListQuery(searchParams) {
  const values = {};
  for (const [key, value] of searchParams) {
    if (Object.hasOwn(values, key)) throw new Error('Tham số bị lặp: ' + key);
    if (Object.hasOwn(textFilters, key)) {
      if (!value.trim() || value.length > textFilters[key]) throw new Error('Tham số không hợp lệ: ' + key);
      values[key] = value.trim();
    } else if (numericFilters.has(key)) {
      const number = Number(value);
      if (!/^\d+$/.test(value) || !Number.isSafeInteger(number)) throw new Error('Tham số không hợp lệ: ' + key);
      values[key] = number;
    } else if (key === 'cursor') {
      values.cursor = decodeCursor(value);
    } else {
      throw new Error('Tham số không được hỗ trợ: ' + key);
    }
  }

  const { brand, category, audience, size, q, minPrice, maxPrice, limit = 20, cursor } = values;
  if (limit < 1 || limit > 50) throw new Error('limit phải từ 1 đến 50.');
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw new Error('minPrice không được lớn hơn maxPrice.');
  }

  const filter = {};
  if (brand) filter.brand = brand;
  if (category) filter.category = category;
  if (audience) filter.audience = audience;
  if (size) {
    filter.sizes = size;
    filter.soldOut = { $ne: true };
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) filter.price.$gte = minPrice;
    if (maxPrice !== undefined) filter.price.$lte = maxPrice;
  }
  if (q) {
    const literal = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(literal, 'i');
    filter.$or = [{ name: regex }, { brand: regex }, { _id: regex }];
  }
  if (cursor) filter._id = { $gt: cursor };

  return { filter, limit };
}

export async function handleCatalogV1(url, res, { products, sendJson }) {
  const fail = (status, code, message) => sendJson(res, status, { error: { code, message } });

  if (url.pathname === '/api/v1/products') {
    let query;
    try {
      query = parseListQuery(url.searchParams);
    } catch (error) {
      return fail(400, 'BAD_REQUEST', error.message);
    }

    const { filter, limit } = query;
    try {
      const rows = await products.find(filter, { projection }).sort({ _id: 1 }).limit(limit + 1).toArray();
      const nextCursor = rows.length > limit ? encodeCursor(rows[limit - 1]._id) : null;
      return sendJson(res, 200, { items: rows.slice(0, limit).map(catalogProduct), nextCursor });
    } catch {
      return fail(503, 'SERVICE_UNAVAILABLE', 'Chưa tải được danh mục từ MongoDB.');
    }
  }

  if (!url.pathname.startsWith(detailPrefix)) {
    return fail(404, 'NOT_FOUND', 'Không tìm thấy API.');
  }

  let id;
  try {
    id = decodeURIComponent(url.pathname.slice(detailPrefix.length));
  } catch {
    return fail(400, 'BAD_REQUEST', 'Mã sản phẩm không hợp lệ.');
  }
  if (!productIdPattern.test(id) || url.searchParams.size) {
    return fail(400, 'BAD_REQUEST', 'Mã sản phẩm hoặc tham số không hợp lệ.');
  }

  try {
    const row = await products.findOne({ _id: id.toLowerCase() }, { projection });
    return row
      ? sendJson(res, 200, catalogProduct(row))
      : fail(404, 'NOT_FOUND', 'Không tìm thấy sản phẩm.');
  } catch {
    return fail(503, 'SERVICE_UNAVAILABLE', 'Chưa tải được sản phẩm từ MongoDB.');
  }
}
