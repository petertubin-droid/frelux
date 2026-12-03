/**
 * Prices a role takeoff against a market rate map.
 *
 * Every engine reports what it consumes as roles, and every market answers a
 * role with one of its own priced materials. This turns the two into money
 * without inventing anything: a role with no rate is named as unpriced instead
 * of being dropped, filled with a neighbour market's figure, or converted from
 * another currency.
 */

export interface RoleQuantity {
  role: string;
  quantity: number;
  unit: string;
  basis: string;
}

export interface PricedRoleLine {
  role: string;
  quantity: number;
  unit: string;
  unitPrice: number | null;
  amount: number | null;
  basis: string;
}

export interface PricedRoles {
  lines: PricedRoleLine[];
  total: number;
  currency: string;
  /** Roles the market could not price, named so the gap is visible. */
  unpriced: string[];
}

const round = (value: number, places = 2) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

export function priceRoles(
  roles: RoleQuantity[],
  rates: Record<string, number | null | undefined>,
  currency: string,
): PricedRoles {
  const lines: PricedRoleLine[] = roles.map((role) => {
    const rate = rates[role.role];
    const unitPrice =
      typeof rate === "number" && Number.isFinite(rate) && rate >= 0
        ? rate
        : null;
    return {
      role: role.role,
      quantity: role.quantity,
      unit: role.unit,
      unitPrice,
      amount: unitPrice === null ? null : round(unitPrice * role.quantity, 2),
      basis: role.basis,
    };
  });
  const total = round(
    lines.reduce((sum, line) => sum + (line.amount ?? 0), 0),
    2,
  );
  return {
    lines,
    total,
    currency,
    unpriced: lines
      .filter((line) => line.amount === null)
      .map((line) => line.role),
  };
}
