using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Data;

public static class DefaultAddressCleanup
{
    public static async Task RemoveAsync(ApplicationDbContext db)
    {
        var sampleAddresses = await db.Addresses
            .Where(address =>
                (address.Label == "Home"
                    && address.AddressLine1 == "24, MG Road"
                    && address.AddressLine2 == "Navrangpura"
                    && address.City == "Ahmedabad"
                    && address.PostalCode == "380009")
                || (address.Label == "Work"
                    && address.AddressLine1 == "5th Floor, Commerce Plaza"
                    && address.AddressLine2 == "Satellite Road"
                    && address.City == "Ahmedabad"
                    && address.PostalCode == "380015")
                || (address.Label == "Studio"
                    && address.AddressLine1 == "18, Riverfront Lane"
                    && address.AddressLine2 == "Adajan"
                    && address.City == "Surat"
                    && address.PostalCode == "395007")
                || (address.Label == "Parents"
                    && address.AddressLine1 == "12, Lake View Road"
                    && address.AddressLine2 == "Alkapuri"
                    && address.City == "Vadodara"
                    && address.PostalCode == "390007"))
            .ToListAsync();

        if (sampleAddresses.Count == 0)
        {
            return;
        }

        db.Addresses.RemoveRange(sampleAddresses);
        await db.SaveChangesAsync();
    }
}
