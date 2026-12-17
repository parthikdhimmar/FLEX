"use client";
import { useEffect, useState } from "react";
import {
  AccountLayout,
  PageHeading,
  ApiMessage,
  SignInRequired,
  getCurrentUserId,
  useApi,
  apiFetch,
  Icon,
} from "@/components/store/StoreUI";
import ConfirmDialog from "@/components/store/ConfirmDialog";
import FlexSelect from "@/components/store/FlexSelect";
import { showToast } from "@/lib/toast";

const ADDRESS_LABELS = [
  { value: "Home", color: "green" },
  { value: "Work", color: "blue" },
  { value: "Gym", color: "orange" },
  { value: "Company", color: "purple" },
  { value: "Studio", color: "yellow" },
  { value: "Parents", color: "rose" },
  { value: "Other", color: "slate" },
];

const blank = {
  label: "Home",
  labelColor: "green",
  fullName: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
  isDefault: false,
};
export default function Page() {
  const [currentUserId, setCurrentUserId] = useState(null);
  const [userReady, setUserReady] = useState(false);

  useEffect(() => {
    setCurrentUserId(getCurrentUserId());
    setUserReady(true);
  }, []);

  if (!userReady) {
    return (
      <AccountLayout active="addresses">
        <div className="saved-addresses-page">
          <PageHeading
            title="Saved Addresses"
            subtitle="Manage your delivery locations for faster checkout."
          />
          <ApiMessage loading />
        </div>
      </AccountLayout>
    );
  }

  if (!currentUserId) {
    return (
      <AccountLayout active="addresses">
        <div className="saved-addresses-page">
          <PageHeading
            title="Saved Addresses"
            subtitle="Manage your delivery locations for faster checkout."
          />
          <SignInRequired message="Sign in to manage your delivery addresses." />
        </div>
      </AccountLayout>
    );
  }

  return <SavedAddressesContent userId={currentUserId} />;
}

function SavedAddressesContent({ userId }) {
  const { data, loading, error, reload } = useApi(
    `/users/${userId}/addresses`,
    [userId],
  );
  const [show, setShow] = useState(false),
    [form, setForm] = useState(blank),
    [editingId, setEditingId] = useState(null),
    [status, setStatus] = useState(""),
    [confirmDialog, setConfirmDialog] = useState(null);
  const resetForm = () => {
    setShow(false);
    setEditingId(null);
    setForm(blank);
    setStatus("");
  };
  const startEdit = (address) => {
    setEditingId(address.id);
    const labelOption = ADDRESS_LABELS.find((option) => option.value === address.label);
    setForm({
      ...blank,
      ...address,
      labelColor: address.labelColor || labelOption?.color || "green",
    });
    setStatus("");
    setShow(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const add = async (e) => {
    e.preventDefault();
    try {
      await apiFetch(
        editingId
          ? `/users/${userId}/addresses/${editingId}`
          : `/users/${userId}/addresses`,
        {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify(form),
        },
      );
      resetForm();
      reload();
    } catch (err) {
      setStatus(err.message);
    }
  };
  const remove = (id) => {
    setConfirmDialog({ type: "remove", id });
  };
  const confirmRemove = async () => {
    const id = confirmDialog?.id;
    setConfirmDialog(null);
    if (!id) return;

    try {
      await apiFetch(`/users/${userId}/addresses/${id}`, {
        method: "DELETE",
      });
      reload();
    } catch (err) {
      showToast(err.message || "Unable to remove this address.", "error");
    }
  };
  const setDefault = async (id) => {
    try {
      await apiFetch(`/users/${userId}/addresses/${id}/default`, {
        method: "PUT",
      });
      reload();
    } catch (err) {
      showToast(err.message || "Unable to set the default address.", "error");
    }
  };
  const removeAll = async () => {
    if (!data?.length) return;
    setConfirmDialog({ type: "remove-all" });
  };
  const confirmRemoveAll = async () => {
    setConfirmDialog(null);

    try {
      await apiFetch(`/users/${userId}/addresses`, { method: "DELETE" });
      reload();
    } catch (err) {
      showToast(err.message || "Unable to remove all addresses.", "error");
    }
  };
  return (
    <AccountLayout active="addresses">
      <div className="saved-addresses-page">
        <PageHeading
          title="Saved Addresses"
          subtitle="Manage your delivery locations for faster checkout."
        />
        <div className="button-row saved-addresses-actions">
          <button className="primary-button" onClick={() => setShow(!show)} type="button">
          <Icon name={show ? "x" : "plus"} />
          {show ? "Close address form" : "Add new address"}
        </button>
          {data?.length > 0 && (
            <button className="secondary-button remove-all-addresses" onClick={removeAll} type="button">
              <Icon name="trash" />
              Remove all
            </button>
          )}
        </div>
        {show && (
          <form className="panel saved-address-form" onSubmit={add}>
            <div className="saved-address-form__header">
              <p className="eyebrow">{editingId ? "EDIT ADDRESS" : "NEW ADDRESS"}</p>
              <button
                aria-label="Close address form"
                className="saved-address-form__cancel"
                onClick={resetForm}
                title="Close address form"
                type="button"
              >
                <Icon name="x" size={18} />
              </button>
            </div>
            <div className="form-grid">
            <div className="field">
              <label htmlFor="address-label">Label</label>
              <FlexSelect
                id="address-label"
                required
                value={form.label}
                onChange={(e) => {
                  const label = e.target.value;
                  const option = ADDRESS_LABELS.find((item) => item.value === label);
                  setForm({
                    ...form,
                    label,
                    labelColor: option?.color || "green",
                  });
                }}
              >
                {ADDRESS_LABELS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.value}
                  </option>
                ))}
              </FlexSelect>
            </div>
            {[
              ["fullName", "Full name"],
              ["phone", "Phone"],
              ["addressLine1", "Address line 1"],
              ["addressLine2", "Address line 2"],
              ["city", "City"],
              ["state", "State"],
              ["postalCode", "Postal code"],
              ["country", "Country"],
            ].map(([k, l]) => (
              <div
                className={`field ${k === "addressLine1" || k === "addressLine2" ? "full" : ""}`}
                key={k}
              >
                <label>{l}</label>
                <input
                  required={!["addressLine2"].includes(k)}
                  value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </div>
            ))}
          </div>
            {status && <p>{status}</p>}
            <div className="button-row">
              <button className="primary-button">
                {editingId ? "Update address" : "Save address"}
              </button>
            </div>
        </form>
      )}
      {loading || error ? (
        <ApiMessage loading={loading} error={error} />
      ) : data?.length ? (
        <div className="address-grid">
          {data.map((a) => (
            <article className="address-card" key={a.id}>
              <span className={`tag address-label--${a.labelColor || "green"}`}>
                {a.isDefault ? "Default address" : a.label}
              </span>
              <h3>{a.fullName}</h3>
              <small>{a.phone}</small>
              <div className="address-card__location">
                <Icon name="pin" size={18} />
                <p>
                  {a.addressLine1}
                  <br />
                  {a.addressLine2 && (
                    <>
                      {a.addressLine2}
                      <br />
                    </>
                  )}
                  {a.city}, {a.state} {a.postalCode}
                  <br />
                  {a.country}
                </p>
              </div>
              <div className="address-actions">
                <div className="address-edit-actions">
                  <button onClick={() => startEdit(a)} type="button">
                    <Icon name="edit" size={16} />
                    Edit
                  </button>
                  <button onClick={() => remove(a.id)} type="button">
                    <Icon name="trash" size={16} />
                    Remove
                  </button>
                </div>
                <button
                  className={`address-default-action${a.isDefault ? " is-default" : ""}`}
                  disabled={a.isDefault}
                  onClick={() => setDefault(a.id)}
                  type="button"
                >
                  <Icon name="checkCircle" size={17} />
                  {a.isDefault ? "Default address" : "Set as default"}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="saved-addresses-empty">
          <span className="saved-addresses-empty__icon" aria-hidden="true">
            <Icon name="pin" size={24} />
          </span>
          <p className="eyebrow">YOUR DELIVERY BOOK</p>
          <h2>No saved addresses yet</h2>
          <p>Add your first delivery address to make checkout faster.</p>
          <button
            className="secondary-button"
            onClick={() => setShow(true)}
            type="button"
          >
            <Icon name="plus" size={16} />
          Add your first address
          </button>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmDialog)}
        eyebrow={confirmDialog?.type === "remove-all" ? "REMOVE ALL ADDRESSES" : "REMOVE ADDRESS"}
        title={confirmDialog?.type === "remove-all" ? "Remove every saved address?" : "Remove this saved address?"}
        message={
          confirmDialog?.type === "remove-all"
            ? "This will permanently remove every saved delivery address from your account."
            : "This address will be permanently removed from your account."
        }
        confirmLabel={confirmDialog?.type === "remove-all" ? "Remove all" : "Remove address"}
        cancelLabel={confirmDialog?.type === "remove-all" ? "Keep addresses" : "Keep address"}
        icon="trash"
        onCancel={() => setConfirmDialog(null)}
        onConfirm={confirmDialog?.type === "remove-all" ? confirmRemoveAll : confirmRemove}
      />
      </div>
    </AccountLayout>
  );
}
