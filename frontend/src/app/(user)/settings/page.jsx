"use client";
import { useState } from "react";
import { AccountLayout, PageHeading, Icon } from "@/components/store/StoreUI";

function Row({ icon, title, text, toggle, on = true }) {
  const [value, setValue] = useState(on);

  return (
    <div className="setting-row">
      <Icon name={icon} />
      <div>
        <strong>{title}</strong>
        <small>{text}</small>
      </div>
      {toggle ? (
        <button
          className={`toggle ${value ? "on" : ""}`}
          onClick={() => setValue(!value)}
          aria-label={title}
        />
      ) : (
        <Icon name="arrow" />
      )}
    </div>
  );
}
export default function Page() {
  return (
    <AccountLayout active="settings">
      <div className="settings-page">
        <PageHeading
          title="Settings"
          subtitle="Control your account preferences, notifications and security."
        />
        <div className="settings-grid">
        <div>
          <div className="panel">
            <h3>Account preferences</h3>
            <Row icon="settings" title="Language" text="English (India)" />
            <Row icon="bag" title="Currency" text="INR (₹)" />
            <Row
              icon="star"
              title="Dark mode"
              text="Switch between light and dark theme."
              toggle
              on={false}
            />
          </div>
          <div className="panel">
            <h3>Privacy & security</h3>
            <Row
              icon="lock"
              title="Change password"
              text="Update your account password."
            />
            <Row
              icon="shield"
              title="Two-factor authentication"
              text="Add an extra layer of security."
            />
            <Row
              icon="trash"
              title="Delete account"
              text="Permanently delete your account and data."
            />
          </div>
        </div>
        <div>
          <div className="panel">
            <h3>Notification preferences</h3>
            <Row
              icon="mail"
              title="Email notifications"
              text="Receive updates by email."
              toggle
            />
            <Row
              icon="phone"
              title="SMS updates"
              text="Get important updates by SMS."
              toggle
            />
            <Row
              icon="box"
              title="Order alerts"
              text="Order status and delivery updates."
              toggle
            />
            <Row
              icon="heart"
              title="Wishlist alerts"
              text="Get notified when items are on sale."
              toggle
            />
            <Row
              icon="star"
              title="Marketing emails"
              text="Offers and new arrivals."
              toggle
              on={false}
            />
          </div>
          <button className="primary-button" style={{ width: "100%" }}>
            Save changes
          </button>
        </div>
      </div>
      </div>
    </AccountLayout>
  );
}
