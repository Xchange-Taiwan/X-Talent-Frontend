import type { Category } from '@/types/category';

const options = (labels: string[], prefix: string) =>
  labels.map((label, i) => ({ value: `${prefix}_${i}`, label }));

/**
 * Same shape as the real position catalog (6 groups, 40 positions), for
 * stories and tests that need a list long enough to scroll (#1014).
 */
export const fullPositionCategories: Category[] = [
  {
    key: 'cs',
    label: '客服業務',
    options: options(
      ['客服專員', '業務代表', '客戶成功經理', '售前顧問'],
      'cs'
    ),
  },
  {
    key: 'fin',
    label: '財務金融',
    options: options(['財務分析師', '會計師', '投資分析師'], 'fin'),
  },
  {
    key: 'mkt',
    label: '行銷企劃',
    options: options(
      ['數位行銷', '品牌行銷', '內容行銷', '社群經營', '行銷企劃', '成長駭客'],
      'mkt'
    ),
  },
  {
    key: 'ops',
    label: '行政營運',
    options: options(
      ['人資專員', '營運專員', '專案經理', '行政助理', '採購專員'],
      'ops'
    ),
  },
  {
    key: 'pd',
    label: '產品設計',
    options: options(
      [
        '產品經理',
        'UI 設計師',
        'UX 設計師',
        'UX 研究員',
        '視覺設計師',
        '產品營運',
        '技術產品經理',
      ],
      'pd'
    ),
  },
  {
    key: 'sw',
    label: '軟體開發',
    options: options(
      [
        '前端工程師',
        '後端工程師',
        '全端工程師',
        'iOS 工程師',
        'Android 工程師',
        '資料工程師',
        '資料分析師',
        '資料科學家',
        'AI 工程師',
        '機器學習工程師',
        'DevOps 工程師',
        'SRE 工程師',
        '測試工程師',
        '資安工程師',
        '韌體工程師',
      ],
      'sw'
    ),
  },
];
