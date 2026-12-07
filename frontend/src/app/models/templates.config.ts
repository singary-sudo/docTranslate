import { DocTemplate } from './ocr.models';

/**
 * Business extraction templates — pure configuration.
 * Add a new document type here and every screen (picker, review, PDF) adapts.
 */
export const DOC_TEMPLATES: DocTemplate[] = [
  {
    id: 'receipt',
    name: '商業收據 / 發票',
    description: '提取商戶、日期、明細與總金額',
    schema: {
      merchant: '商戶名稱',
      date: '交易日期 (YYYY-MM-DD)',
      currency: '貨幣單位',
      total: '總金額數字',
      items: '購買項目簡述',
    },
  },
  {
    id: 'business_card',
    name: '商務名片',
    description: '提取姓名、職位、公司與聯繫方式',
    schema: {
      name: '姓名',
      title: '職位頭銜',
      company: '公司名稱',
      phone: '電話號碼',
      email: '電子郵箱',
    },
  },
  {
    id: 'contract',
    name: '合同 / 協議',
    description: '提取簽約雙方、金額與關鍵條款',
    schema: {
      party_a: '甲方名稱',
      party_b: '乙方名稱',
      sign_date: '簽署日期 (YYYY-MM-DD)',
      amount: '合同金額與幣種',
      key_terms: '關鍵條款摘要',
    },
  },
  {
    id: 'general',
    name: '通用純文字',
    description: '完整轉錄文檔文字，不限制字段',
    schema: null,
  },
];

export function findTemplate(id: string): DocTemplate {
  return DOC_TEMPLATES.find((t) => t.id === id) ?? DOC_TEMPLATES[DOC_TEMPLATES.length - 1];
}
