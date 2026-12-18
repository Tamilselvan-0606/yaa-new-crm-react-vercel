import { baseClient, baseApi } from '../baseApi';
import {
  ItemSettingsPayload,
  ItemSettingsResponse,
  UpdateItemSettingsPayload,
} from './itemSettingsTypes';

export * from './itemSettingsTypes';

/** Strips UI-only / read-only fields so PUT /settings/item matches the strict 22-field schema. */
export const sanitizeItemSettingsPayload = (
  cfg: UpdateItemSettingsPayload,
): ItemSettingsPayload => ({
  enableItem: Boolean(cfg.enableItem),
  stockMaintenance: Boolean(cfg.stockMaintenance),
  itemUnits: Boolean(cfg.itemUnits),
  itemCategory: Boolean(cfg.itemCategory),
  partyWiseItemRate: Boolean(cfg.partyWiseItemRate),
  itemWiseTax: Boolean(cfg.itemWiseTax),
  hsnSacCode: Boolean(cfg.hsnSacCode),
  itemWiseDiscount: Boolean(cfg.itemWiseDiscount),
  wholesalePrice: Boolean(cfg.wholesalePrice),
  mrpEnabled: Boolean(cfg.mrpEnabled),
  mrpLabel: (cfg.mrpLabel || 'MRP').trim(),
  calculateSalePriceFromMrpDisc: Boolean(cfg.calculateSalePriceFromMrpDisc),
  calculateTaxOnMrp: Boolean(cfg.calculateTaxOnMrp),
  batchNoEnabled: Boolean(cfg.batchNoEnabled),
  batchNoLabel: (cfg.batchNoLabel || 'Batch No.').trim(),
  expDateEnabled: Boolean(cfg.expDateEnabled),
  expDateFormat: cfg.expDateFormat || 'mm/yy',
  expDateLabel: (cfg.expDateLabel || 'Exp. Date').trim(),
  mfgDateEnabled: Boolean(cfg.mfgDateEnabled),
  mfgDateFormat: cfg.mfgDateFormat || 'dd/mm/yy',
  mfgDateLabel: (cfg.mfgDateLabel || 'Mfg. Date').trim(),
  customFields: Array.isArray(cfg.customFields)
    ? cfg.customFields.map((cf) => ({
        id: cf.id,
        name: cf.name,
        type: cf.type,
        required: Boolean(cf.required),
        enabled: Boolean(cf.enabled),
        showInPrint: Boolean(cf.showInPrint),
      }))
    : [],
});

export const itemSettingsEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getItemSettings: builder.query<ItemSettingsResponse, void>({
      query: () => '/settings/item',
      providesTags: ['ItemSetting'],
    }),

    updateItemSettings: builder.mutation<
      ItemSettingsResponse,
      UpdateItemSettingsPayload
    >({
      query: (payload) => ({
        url: '/settings/item',
        method: 'PUT',
        body: sanitizeItemSettingsPayload(payload),
      }),
      invalidatesTags: ['ItemSetting', 'ActivityLog'],
    }),

    resetItemSettings: builder.mutation<ItemSettingsResponse, void>({
      query: () => ({
        url: '/settings/item/reset',
        method: 'POST',
        body: {},
      }),
      invalidatesTags: ['ItemSetting', 'ActivityLog'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetItemSettingsQuery,
  useLazyGetItemSettingsQuery,
  useUpdateItemSettingsMutation,
  useResetItemSettingsMutation,
} = itemSettingsEndpoints;

export const itemSettingsApi = {
  getItemSettings: async (): Promise<ItemSettingsResponse> => {
    const response = await baseClient.get<ItemSettingsResponse>('/settings/item');
    return response.data;
  },

  updateItemSettings: async (
    payload: UpdateItemSettingsPayload,
  ): Promise<ItemSettingsResponse> => {
    const response = await baseClient.put<ItemSettingsResponse>(
      '/settings/item',
      sanitizeItemSettingsPayload(payload),
    );
    return response.data;
  },

  resetItemSettings: async (): Promise<ItemSettingsResponse> => {
    const response = await baseClient.post<ItemSettingsResponse>(
      '/settings/item/reset',
      {},
    );
    return response.data;
  },
};
