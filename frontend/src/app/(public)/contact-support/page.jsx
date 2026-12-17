"use client";
import { useState } from "react";
import { PageFrame, PageHeading, Icon } from "@/components/store/StoreUI";
import { createSupportTicket } from "@/services/api/supportApi";
import FlexSelect from "@/components/store/FlexSelect";
export default function Page() {
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    subject: "Order help",
    orderNumber: "",
    message: "",
  });
  const [status, setStatus] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    setStatus("Sending...");
    try {
      const r = await createSupportTicket(form);
      setStatus(`Ticket #${r.ticketNumber} created successfully.`);
    } catch (err) {
      setStatus(err.message);
    }
  };
  return (
    <PageFrame>
      <div className="contact-page">
        <PageHeading
          title="Contact Support"
          subtitle="We're here to help with orders, returns, deliveries and account questions."
        />
        <div className="contact-layout">
        <form className="panel" onSubmit={submit}>
          <div className="panel-title">
            <h2>Send us a message</h2>
          </div>
          <div className="form-grid">
            <div className="field">
              <label>Full name</label>
              <input
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Email address</label>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Subject</label>
              <FlexSelect
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
              >
                <option>Order help</option>
                <option>Return request</option>
                <option>Delivery issue</option>
                <option>Account help</option>
                <option>Other</option>
              </FlexSelect>
            </div>
            <div className="field">
              <label>Order number (optional)</label>
              <input
                value={form.orderNumber}
                onChange={(e) =>
                  setForm({ ...form, orderNumber: e.target.value })
                }
              />
            </div>
            <div className="field full">
              <label>Message</label>
              <textarea
                required
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
              />
            </div>
          </div>
          {status && <p className="demo-note">{status}</p>}
          <button className="primary-button" style={{ width: "100%" }}>
            <Icon name="mail" />
            Send message
          </button>
        </form>
        <div className="contact-info">
          <div className="panel">
            <div className="panel-title">
              <h2>Contact information</h2>
            </div>
            <div className="setting-row">
              <Icon name="mail" />
              <div>
                <strong>Email support</strong>
                <small>support@flex.com</small>
              </div>
              <Icon name="arrow" />
            </div>
            <div className="setting-row">
              <Icon name="phone" />
              <div>
                <strong>Call us</strong>
                <small>+91 98765 43210</small>
              </div>
              <Icon name="arrow" />
            </div>
            <div className="setting-row">
              <Icon name="headset" />
              <div>
                <strong>Live chat</strong>
                <small>Chat with our team</small>
              </div>
              <Icon name="arrow" />
            </div>
            <div className="setting-row">
              <Icon name="settings" />
              <div>
                <strong>Working hours</strong>
                <small>Mon–Sat, 9:00 AM–8:00 PM IST</small>
              </div>
            </div>
          </div>
          <div className="panel">
            <h3>Quick answers</h3>
            <div className="ticket">
              <span>How do I track my order?</span>
              <Icon name="arrow" />
            </div>
            <div className="ticket">
              <span>What is your return policy?</span>
              <Icon name="arrow" />
            </div>
            <div className="ticket">
              <span>When will I get my refund?</span>
              <Icon name="arrow" />
            </div>
          </div>
        </div>
        </div>
      </div>
    </PageFrame>
  );
}
