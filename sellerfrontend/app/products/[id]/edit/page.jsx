import ProductEditor from "../../../../components/ProductEditor";

export default async function EditProductPage({ params }) {
  const { id } = await params;
  return <ProductEditor productId={id} />;
}
