import type {
  PricingCatalogDetail,
  PricingModelGroupsData,
  UserGroupInfo,
} from "@/openapi";

export type TransferBasis = "adequacy" | "dpf" | "scc" | "none" | "unknown";

// Most conservative profile across the channels behind a group. Loose on
// purpose: the generated gateway types carry prompts and transfer as strings.
export type GroupDataPolicy = {
  seat_country?: string;
  prompts?: string;
  transfer?: string;
  unsafe_third_country?: boolean;
};

// A group without any recorded policy is absent from the map.
export type GroupProviders = Record<string, GroupDataPolicy>;

export type GroupClientRestriction = {
  allowed_clients: string[];
  require_stream?: boolean;
};

// A group without client restrictions is absent from the map.
export type GroupClientRestrictions = Record<string, GroupClientRestriction>;

export type ModelDetailData = PricingCatalogDetail & {
  usable_group?: Record<string, string>;
  group_client_restrictions?: GroupClientRestrictions;
};

export type ModelGroupsData = PricingModelGroupsData & {
  usable_group?: Record<string, string>;
  group_client_restrictions?: GroupClientRestrictions;
};

export type UserGroup = UserGroupInfo;
