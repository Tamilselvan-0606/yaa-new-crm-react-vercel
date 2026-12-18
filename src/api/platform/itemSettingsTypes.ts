import type {
  ExpDateFormat,
  ItemCustomFieldConfig,
  ItemSettingsConfig,
  MfgDateFormat,
} from '../../views/sale-management/inventory/ItemSettingsModal';

/** Strict 22-field payload accepted by PUT /settings/item. */
export interface ItemSettingsPayload {
  enableItem: boolean;
  stockMaintenance: boolean;
  itemUnits: boolean;
  itemCategory: boolean;
  partyWiseItemRate: boolean;
  itemWiseTax: boolean;
  hsnSacCode: boolean;
  itemWiseDiscount: boolean;
  wholesalePrice: boolean;
  mrpEnabled: boolean;
  mrpLabel: string;
  calculateSalePriceFromMrpDisc: boolean;
  calculateTaxOnMrp: boolean;
  batchNoEnabled: boolean;
  batchNoLabel: string;
  expDateEnabled: boolean;
  expDateFormat: ExpDateFormat;
  expDateLabel: string;
  mfgDateEnabled: boolean;
  mfgDateFormat: MfgDateFormat;
  mfgDateLabel: string;
  customFields: ItemCustomFieldConfig[];
}

export interface ItemSettingsData extends ItemSettingsPayload {
  updatedAt?: string;
}

export interface ItemSettingsResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: ItemSettingsData;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export type UpdateItemSettingsPayload = ItemSettingsPayload | ItemSettingsConfig;
