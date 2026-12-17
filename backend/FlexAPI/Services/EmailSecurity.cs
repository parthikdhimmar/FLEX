using System.Net.Mail;

namespace FlexAPI.Services;

public static class EmailSecurity
{
    public static string NormalizeEmail(string? value) => (value ?? "").Trim().ToLowerInvariant();

    public static bool IsValidEmail(string value)
    {
        if (value.Length > 254 || value.Any(char.IsWhiteSpace)) return false;
        try
        {
            var address = new MailAddress(value);
            return string.Equals(address.Address, value, StringComparison.OrdinalIgnoreCase)
                && value.Contains('@')
                && value[(value.LastIndexOf('@') + 1)..].Contains('.');
        }
        catch (FormatException)
        {
            return false;
        }
    }
}
