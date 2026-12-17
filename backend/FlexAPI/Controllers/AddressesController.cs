using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Models;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/users/{userId:int}/addresses")]
[Authorize]
[UserScope]
public class AddressesController(ApplicationDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(int userId) => Ok(await db.Addresses.Where(x => x.UserId == userId).OrderByDescending(x => x.IsDefault).ThenBy(x => x.Id).ToListAsync());

    [HttpPut("{id:int}/default")]
    public async Task<IActionResult> SetDefault(int userId, int id)
    {
        var address = await db.Addresses.FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId);
        if (address is null) return NotFound(new { message = "Address not found." });

        var addresses = await db.Addresses.Where(x => x.UserId == userId).ToListAsync();
        foreach (var row in addresses)
        {
            row.IsDefault = row.Id == id;
        }

        await db.SaveChangesAsync();
        return Ok(address);
    }

    [HttpPost]
    public async Task<IActionResult> Add(int userId, AddressRequest r)
    {
        if (r.IsDefault) foreach (var x in await db.Addresses.Where(x => x.UserId == userId).ToListAsync()) x.IsDefault = false;
        var a = new Address { UserId = userId, Label = r.Label, LabelColor = NormalizeLabelColor(r.LabelColor), FullName = r.FullName, Phone = r.Phone, AddressLine1 = r.AddressLine1, AddressLine2 = r.AddressLine2, City = r.City, State = r.State, PostalCode = r.PostalCode, Country = r.Country, IsDefault = r.IsDefault };
        db.Addresses.Add(a); await db.SaveChangesAsync(); return CreatedAtAction(nameof(Get), new { userId }, a);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int userId, int id, AddressRequest r)
    {
        var a = await db.Addresses.FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId);
        if (a is null) return NotFound();

        if (r.IsDefault)
        {
            foreach (var address in await db.Addresses.Where(x => x.UserId == userId && x.Id != id).ToListAsync())
            {
                address.IsDefault = false;
            }
        }

        a.Label = r.Label;
        a.LabelColor = NormalizeLabelColor(r.LabelColor);
        a.FullName = r.FullName;
        a.Phone = r.Phone;
        a.AddressLine1 = r.AddressLine1;
        a.AddressLine2 = r.AddressLine2;
        a.City = r.City;
        a.State = r.State;
        a.PostalCode = r.PostalCode;
        a.Country = r.Country;
        a.IsDefault = r.IsDefault;

        await db.SaveChangesAsync();
        return Ok(a);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int userId, int id) { var a = await db.Addresses.FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId); if (a is not null) { db.Remove(a); await db.SaveChangesAsync(); } return NoContent(); }

    [HttpDelete]
    public async Task<IActionResult> DeleteAll(int userId)
    {
        var addresses = await db.Addresses.Where(x => x.UserId == userId).ToListAsync();
        if (addresses.Count > 0)
        {
            db.Addresses.RemoveRange(addresses);
            await db.SaveChangesAsync();
        }

        return NoContent();
    }

    private static string NormalizeLabelColor(string? value) => value?.Trim().ToLowerInvariant() switch
    {
        "blue" => "blue",
        "orange" => "orange",
        "purple" => "purple",
        "yellow" => "yellow",
        "rose" => "rose",
        "slate" => "slate",
        _ => "green"
    };
}
