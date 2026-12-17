export const FEE_POLICY = {
  flexCommissionRate: 0.05,
  paymentFeeRate: 0.015,
  feeTaxRate: 0.18
};

export function getPayoutBreakdown(amount) {
  const sale = Math.max(0, Number(amount) || 0);
  const commission = sale * FEE_POLICY.flexCommissionRate;
  const paymentFee = sale * FEE_POLICY.paymentFeeRate;
  const taxOnFees = (commission + paymentFee) * FEE_POLICY.feeTaxRate;

  return {
    sale,
    commission,
    paymentFee,
    taxOnFees,
    earnings: Math.max(0, sale - commission - paymentFee - taxOnFees)
  };
}
