import rawAdministrativeUnits from "@/data/vietnam-administrative-units.json";
import rawMetadata from "@/data/vietnam-administrative-metadata.json";

export type VietnamWard = {
  code: string;
  fullName: string;
  provinceCode: string;
  postalCode?: string;
};

export type VietnamProvince = {
  code: string;
  fullName: string;
  postalCodePrefix?: string;
  wards: VietnamWard[];
};

type RawWard = {
  Code: string;
  FullName: string;
  ProvinceCode: string;
  PostalCode?: string;
};

type RawProvince = {
  Code: string;
  FullName: string;
  PostalCodePrefix?: string;
  Wards: RawWard[];
};

export const vietnamAdministrativeMetadata = {
  datasetVersion: rawMetadata.DatasetVersion,
  latestDecree: rawMetadata.LatestDecree,
  generatedAt: rawMetadata.GeneratedAt,
} as const;

const provinces: VietnamProvince[] = (rawAdministrativeUnits as RawProvince[]).map((province) => ({
  code: province.Code,
  fullName: province.FullName,
  postalCodePrefix: province.PostalCodePrefix,
  wards: province.Wards.map((ward) => ({
    code: ward.Code,
    fullName: ward.FullName,
    provinceCode: ward.ProvinceCode,
    postalCode: ward.PostalCode,
  })),
}));

const provinceByCode = new Map(provinces.map((province) => [province.code, province]));

export function normalizeVietnameseSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLocaleLowerCase("vi")
    .trim();
}

export function getProvinces(): readonly VietnamProvince[] {
  return provinces;
}

export function getProvinceByCode(code?: string): VietnamProvince | undefined {
  return code ? provinceByCode.get(code) : undefined;
}

export function getWardsByProvinceCode(provinceCode?: string): readonly VietnamWard[] {
  return getProvinceByCode(provinceCode)?.wards ?? [];
}

export function getWardByCode(provinceCode?: string, wardCode?: string): VietnamWard | undefined {
  return getWardsByProvinceCode(provinceCode).find((ward) => ward.code === wardCode);
}

export function searchProvinces(query: string): VietnamProvince[] {
  const normalizedQuery = normalizeVietnameseSearch(query);
  if (!normalizedQuery) return [...provinces];
  return provinces.filter((province) => normalizeVietnameseSearch(province.fullName).includes(normalizedQuery));
}

export function searchWards(provinceCode: string, query: string): VietnamWard[] {
  const normalizedQuery = normalizeVietnameseSearch(query);
  const wards = getWardsByProvinceCode(provinceCode);
  if (!normalizedQuery) return [...wards];
  return wards.filter((ward) => normalizeVietnameseSearch(ward.fullName).includes(normalizedQuery));
}

export function isValidVietnamAddress(provinceCode?: string, wardCode?: string): boolean {
  return Boolean(getWardByCode(provinceCode, wardCode));
}

export function formatVietnamAddress(
  streetAddress?: string,
  wardName?: string,
  provinceName?: string,
): string {
  return [streetAddress, wardName, provinceName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
}
