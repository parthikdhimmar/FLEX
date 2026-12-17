using System.Security.Cryptography;

namespace FlexAPI.Services;

public static class PasswordService
{
    private const int Iterations = 120_000;
    private const int SaltSize = 16;
    private const int KeySize = 32;

    public static string Hash(string password)
    {
        ArgumentNullException.ThrowIfNull(password);
        var salt = RandomNumberGenerator.GetBytes(SaltSize);
        var hash = Rfc2898DeriveBytes.Pbkdf2(password, salt, Iterations, HashAlgorithmName.SHA256, KeySize);
        return $"PBKDF2-SHA256${Iterations}${Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}";
    }

    public static bool Verify(string? password, string? storedHash)
    {
        if (password is null || string.IsNullOrWhiteSpace(storedHash)) return false;

        if (storedHash.StartsWith("PBKDF2-SHA256$", StringComparison.Ordinal))
        {
            var parts = storedHash.Split('$');
            if (parts.Length != 4 || !int.TryParse(parts[1], out var iterations)) return false;

            try
            {
                var salt = Convert.FromBase64String(parts[2]);
                var expected = Convert.FromBase64String(parts[3]);
                var actual = Rfc2898DeriveBytes.Pbkdf2(password, salt, iterations, HashAlgorithmName.SHA256, expected.Length);
                return CryptographicOperations.FixedTimeEquals(actual, expected);
            }
            catch (FormatException)
            {
                return false;
            }
        }

        // Existing local databases contain legacy SHA-256 hashes. Keep them readable
        // for one login so the account can be transparently upgraded.
        var legacy = Convert.ToHexString(SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(password)));
        return CryptographicOperations.FixedTimeEquals(
            System.Text.Encoding.UTF8.GetBytes(legacy.ToUpperInvariant()),
            System.Text.Encoding.UTF8.GetBytes(storedHash.Trim().ToUpperInvariant()));
    }

    public static bool NeedsRehash(string? storedHash) =>
        string.IsNullOrWhiteSpace(storedHash) || !storedHash.StartsWith("PBKDF2-SHA256$", StringComparison.Ordinal);
}
