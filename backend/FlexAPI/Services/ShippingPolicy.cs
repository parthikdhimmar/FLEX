namespace FlexAPI.Services;

public static class ShippingPolicy
{
    public const decimal StandardFee = 199m;

    public static decimal Calculate(decimal subtotal) => subtotal > 0
        ? StandardFee
        : 0m;
}
