
import type { SettingsSuite } from './settingsSuite';

export interface PrefixItem {
  prefix: string;
  nextNumber?: string | number;
  startingNumber?: number;
  padWidth?: number;
  nextFormatted?: string;
  updatedAt?: string;
}

export type TransactionPrefixesMap = Record<string, PrefixItem>;

export interface NumberingSettingsData {
  firmId?: string;
  suite?: SettingsSuite;
  inherited?: boolean;
  prefixOptions?: string[];
  corePrefixes?: TransactionPrefixesMap;
  modulePrefixes?: TransactionPrefixesMap;
  transactionPrefixes: TransactionPrefixesMap;
  updatedAt?: string;
}

export interface NumberingSettingsResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: NumberingSettingsData;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface GetNumberingSettingsParams {
  firmId?: string;
  suite?: SettingsSuite;
  stripOrganizationHeader?: boolean;
}

export interface UpdateNumberingSettingsPayload {
  firmId?: string;
  suite?: SettingsSuite;
  stripOrganizationHeader?: boolean;
  prefixOptions?: string[];
  transactionPrefixes?: Record<string, Partial<PrefixItem>>;
}

export interface ResetNumberingPayload {
  firmId?: string;
  suite?: SettingsSuite;
  stripOrganizationHeader?: boolean;
}

export interface ResetNumberingResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    firmId?: string;
    suite?: SettingsSuite;
    prefixOptions?: string[];
    corePrefixes?: TransactionPrefixesMap;
    transactionPrefixes: TransactionPrefixesMap;
  };
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface AddPrefixOptionPayload {
  prefix: string;
  suite?: SettingsSuite;
  stripOrganizationHeader?: boolean;
}

export type DeletePrefixOptionParams =
  | string
  | {
    prefix: string;
    suite?: SettingsSuite;
    stripOrganizationHeader?: boolean;
  };

export interface AddPrefixOptionResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    prefixOptions: string[];
  };
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface RemovePrefixOptionResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    prefixOptions: string[];
  };
  meta?: {
    timestamp: string;
    requestId: string;
  };
}
