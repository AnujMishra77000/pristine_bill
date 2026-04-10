export type DiscountType = "FLAT" | "PERCENT";

export interface LineItem {
  sr_no: number;
  item_description: string;
  quantity: number;
  hsn_code: string;
  rate: number;
  unit: string;
  discount_type: DiscountType;
  discount_value: number;
  tax_percent: number;
}
