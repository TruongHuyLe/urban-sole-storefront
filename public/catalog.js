import { sportProducts } from './sport-products.js';

const defaultSizes = {
  nam: ['39', '40', '41', '42', '43', '44', '45'],
  nu: ['35', '36', '37', '38', '39', '40', '41'],
  unisex: ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45'],
};

const supersports = 'https://supersports.com.vn/products/';
const nike = 'https://www.nike.com/vn/t/';

export const products = [
  { id: 'cw2288-111', name: "Air Force 1 ’07", brand: 'Nike', color: 'Trắng', audience: 'nam', category: 'sneakers',
    price: 2929000, image: 'nike-air-force.jpg', source: 'Nike Việt Nam', checked: '14/11/2026',
    url: nike + 'air-force-1-07-mens-shoes-WrLlWX/CW2288-111', sizeUnit: 'EU',
    sizes: ['38.5', '39', '40', '40.5', '41', '42', '42.5', '43', '44', '44.5', '45', '45.5', '46', '47', '47.5'] },
  { id: 'mr530ad', name: '530', brand: 'New Balance', color: 'Trắng', audience: 'unisex', category: 'sneakers',
    price: 2859000, image: 'new-balance-530.jpg', source: 'Supersports', checked: '14/11/2026',
    url: supersports + 'giay-sneaker-unisex-new-balance-530-mr530ad-white', sizes: [] },
  { id: '1203a609.112', name: 'GEL-1130', brand: 'ASICS', color: 'Trắng / Xám', audience: 'unisex', category: 'sneakers',
    price: 2799000, image: 'asics-gel-1130.jpg', source: 'Supersports', checked: '14/11/2026',
    url: supersports + 'giay-sneaker-unisex-asics-gel-1130-1203a609-112-wht-gray', sizeUnit: 'US',
    sizes: ['4', '4.5', '5', '5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10'] },
  { id: '39646401', name: 'Palermo Leather', brand: 'PUMA', color: 'Trắng', audience: 'unisex', category: 'sneakers',
    price: 1840000, originalPrice: 2300000, image: 'puma-palermo.jpg', source: 'Supersports', checked: '14/11/2026',
    url: supersports + 'giay-sneaker-unisex-puma-palermo-lth-39646401-puma-white', sizeUnit: 'UK',
    sizes: ['3.5', '4', '4.5', '5', '5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5'] },
  { id: '40765702', name: 'Palermo Dress-Up', brand: 'PUMA', color: 'Nâu', audience: 'nu', category: 'sneakers',
    price: 2300000, image: 'puma-dress-up.jpg', source: 'Supersports', checked: '14/11/2026',
    url: supersports + 'giay-sneaker-nu-puma-palermo-dress-up-40765702-cashew-bro', sizeUnit: 'UK',
    sizes: ['3', '3.5', '4', '4.5', '5', '5.5', '6', '6.5', '7', '7.5', '8', '8.5'] },
  { id: 'fd2722-102', name: 'Pegasus 41', brand: 'Nike', color: 'Trắng / Bạc', audience: 'nam', category: 'chay-bo',
    price: 3829000, image: 'nike-pegasus.jpg', source: 'Nike Việt Nam', checked: '14/11/2026',
    url: nike + 'pegasus-41-mens-road-running-shoes-RZm89S/FD2722-102', sizes: [], soldOut: true },
  ...sportProducts,
].map((product) => ({
  checked: '14/11/2026',
  ...product,
  sizes: product.sizes?.length ? product.sizes : defaultSizes[product.audience] ?? defaultSizes.unisex,
  sizeUnit: product.sizes?.length ? product.sizeUnit : 'EU',
  soldOut: false,
  image: '/images/' + product.image,
}));

export const brands = [...new Set(products.map(({ brand }) => brand))]
  .map((brand) => ({ brand, image: products.find((product) => product.brand === brand).image }));
