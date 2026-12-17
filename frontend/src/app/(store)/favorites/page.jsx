"use client";
import {
  AccountLayout,
  PageHeading,
  ApiMessage,
  ProductCard,
  SignInRequired,
  getCurrentUserId,
  useApi,
  apiFetch,
} from "@/components/store/StoreUI";
export default function Page() {
  const userId = getCurrentUserId();

  if (!userId) {
    return (
      <AccountLayout active="favorites">
        <div className="favorites-page">
          <PageHeading
            title="My Favorites"
            subtitle="Your favorite picks, all in one place."
          />
          <SignInRequired message="Sign in to view and manage your favorites." />
        </div>
      </AccountLayout>
    );
  }

  return <FavoritesContent userId={userId} />;
}

function FavoritesContent({ userId }) {
  const { data, loading, error, reload } = useApi(
    `/users/${userId}/favorites`,
    [userId],
  );
  const remove = async (p) => {
    await apiFetch(`/users/${userId}/favorites/${p.id}`, {
      method: "DELETE",
    });
    reload();
  };
  return (
    <AccountLayout active="favorites">
      <div className="favorites-page">
        <PageHeading
          title="My Favorites"
          subtitle="Your favorite picks, all in one place."
        />
        <ApiMessage
          loading={loading}
          error={error}
          empty={!loading && !error && !data?.length}
        >
          <div className="api-product-grid">
            {data?.map((p) => (
              <ProductCard key={p.id} product={p} favorite onFavorite={remove} />
            ))}
          </div>
        </ApiMessage>
      </div>
    </AccountLayout>
  );
}
