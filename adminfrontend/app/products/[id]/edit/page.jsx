"use client";

import { useParams } from "next/navigation";
import AdminShell from "../../../../components/AdminShell";
import AdminProductEditor from "../../../../components/AdminProductEditor";

export default function EditProductPage() {
  const { id } = useParams();
  return <AdminShell active="products"><AdminProductEditor productId={id} /></AdminShell>;
}
