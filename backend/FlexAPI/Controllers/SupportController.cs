using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Models;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/support")]
public class SupportController(ApplicationDbContext db) : ControllerBase
{
    [HttpPost]
    public async Task<IActionResult> Create(SupportTicketRequest r)
    {
        var email = EmailSecurity.NormalizeEmail(r.Email);
        if (string.IsNullOrWhiteSpace(r.FullName) || !EmailSecurity.IsValidEmail(email)
            || string.IsNullOrWhiteSpace(r.Subject) || string.IsNullOrWhiteSpace(r.Message))
            return BadRequest(new { message = "Enter your name, a valid email, a subject, and a message." });
        if (r.FullName.Length > 120 || r.Subject.Length > 160 || r.Message.Length > 4000)
            return BadRequest(new { message = "Support details exceed the allowed length." });

        var ticket = new SupportTicket
        {
            TicketNumber = $"VX{DateTime.UtcNow:MMddHHmmss}{Random.Shared.Next(10, 99)}",
            FullName = r.FullName.Trim(), Email = email, Subject = r.Subject.Trim(),
            OrderNumber = r.OrderNumber?.Trim() ?? "", Message = r.Message.Trim()
        };
        db.SupportTickets.Add(ticket); await db.SaveChangesAsync();
        return Ok(new { ticket.Id, ticket.TicketNumber, ticket.Status, ticket.CreatedAt });
    }
    [HttpGet]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetAll() => Ok(await db.SupportTickets.OrderByDescending(x => x.CreatedAt).ToListAsync());
}
