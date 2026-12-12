function sizeChart(start, europe, centimeters = []) {
  return europe.map((eu, index) => ({ source: String(start + index / 2), eu: String(eu), cm: centimeters[index] }));
}

const nikeMen = sizeChart(6, [38.5, 39, 40, 40.5, 41, 42, 42.5, 43, 44, 44.5, 45, 45.5, 46, 47, 47.5],
  [9.3125, 9.5, 9.6875, 9.8125, 10, 10.1875, 10.3125, 10.5, 10.6875, 10.8125, 11, 11.1875, 11.3125, 11.5, 11.6875]
    .map((inches) => Number((inches * 2.54).toFixed(1))));
const asicsMen = sizeChart(4, [36, 37, 37.5, 38, 39, 39.5, 40, 40.5, 41.5, 42, 42.5, 43.5, 44, 44.5, 45, 46, 46.5, 47, 48],
  [22.5, 23, 23.5, 24, 24.5, 25, 25.5, 25.75, 26, 26.5, 27, 27.5, 28, 28.25, 28.5, 29, 29.5, 30, 30.5]);
const asicsWomen = sizeChart(5, [35.5, 36, 37, 37.5, 38, 39, 39.5, 40, 40.5, 41.5, 42, 42.5, 43.5, 44, 44.5],
  [22.5, 22.75, 23, 23.5, 24, 24.5, 25, 25.5, 25.75, 26, 26.5, 27, 27.5, 28, 28.5]);
const puma = sizeChart(3, [35.5, 36, 37, 37.5, 38, 38.5, 39, 40, 40.5, 41, 42, 42.5, 43, 44, 44.5, 45, 46, 46.5, 47]);
const newBalanceMen = sizeChart(7, [40, 40.5, 41.5, 42, 42.5, 43, 44, 44.5], [25, 25.5, 26, 26.5, 27, 27.5, 28, 28.5]);

export function shoeSizes(product) {
  const chart = {
    Nike: nikeMen,
    ASICS: product.audience === 'nu' ? asicsWomen : asicsMen,
    PUMA: puma,
    'New Balance': newBalanceMen,
  }[product.brand] ?? [];
  return (product.sizes ?? []).map((source) => {
    const row = chart.find((entry) => (product.sizeUnit === 'EU' ? entry.eu : entry.source) === source);
    return { source, eu: product.sizeUnit === 'EU' ? source : row?.eu, cm: row?.cm };
  });
}

export const shoeEditorial = {
  '1011c167-101': {
    description: 'GEL-KAYANO 33 kết hợp hai loại bọt FF BLAST PLUS và FF BLAST MAX ở đế giữa. Lớp PureGEL ở gót hỗ trợ giảm cảm giác dội khi tiếp đất. Hệ FLUIDSUPPORT giúp dẫn chuyển động bàn chân qua từng bước chạy.',
    specs: [['Thân giày', 'Lưới kỹ thuật'], ['Đệm đế giữa', 'FF BLAST PLUS và FF BLAST MAX'], ['Đệm gót', 'PureGEL'], ['Hỗ trợ ổn định', 'FLUIDSUPPORT']],
  },
  'cw2288-111': {
    description: 'Air Force 1 ’07 giữ dáng giày bóng rổ cổ điển với các lỗ thoáng trên mũi. Đệm Nike Air nằm trong đế, còn đế ngoài cao su có vòng xoay ở phần trước bàn chân.',
    specs: [['Thân giày', 'Da'], ['Đệm', 'Nike Air'], ['Đế ngoài', 'Cao su']],
  },
};
