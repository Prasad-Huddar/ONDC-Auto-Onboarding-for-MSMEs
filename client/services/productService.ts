import { ProductDTO } from "@shared/api";

const BASE = "/api/products";

export async function fetchProducts(): Promise<ProductDTO[]> {
  const res = await fetch(BASE);
  if (!res.ok) throw new Error("Failed to fetch products");
  return res.json();
}

export async function createProduct(input: Omit<ProductDTO, "_id" | "createdAt" | "updatedAt">): Promise<ProductDTO> {
  const res = await fetch(BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error("Failed to create product");
  return res.json();
}

export async function updateProduct(id: string, input: Partial<ProductDTO>): Promise<ProductDTO> {
  const res = await fetch(`${BASE}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error("Failed to update product");
  return res.json();
}

export async function deleteProduct(id: string): Promise<{ success: boolean }> {
  const res = await fetch(`${BASE}/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete product");
  return res.json();
}






