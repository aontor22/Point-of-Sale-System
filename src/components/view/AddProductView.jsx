import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ProductInformationCard from "../ui/product/ProductsInformationCard";
import PricingStocksSection from "../ui/product/PricingStocksSection";
import ImagesSection from "../ui/product/ImagesSection";
import { Button } from "../ui/button";
import CustomFieldsSection from "../ui/product/CustomFieldSection";
import {
  createProduct,
  generateProductItemCode,
  generateProductSku,
  getCreateProductOptions,
} from "@/services/productService";
import { appToast } from "@/components/ui/AppToast";


const appendFormValue = (formData, key, value) => {
  if (value === undefined || value === null) return;
  formData.append(key, value);
};

const buildProductPayload = (productInfo, pricing, customs, images) => {
  const payload = {
    ...productInfo,
    ...pricing,
    quantity: Number(pricing.quantity || 0),
    quantityAlert: Number(pricing.quantityAlert || 0),
    costPrice: Number(pricing.costPrice || 0),
    price: Number(pricing.price || 0),
    discountValue: pricing.discountValue || null,
    ...customs,
    warrantyId: customs.warrantyId || null,
    status: true,
  };

  const imageFile = images?.[0];

  if (!(imageFile instanceof File)) {
    return {
      ...payload,
      image: null,
    };
  }

  const formData = new FormData();

  Object.entries(payload).forEach(([key, value]) => {
    appendFormValue(formData, key, value);
  });

  formData.append("image", imageFile);

  return formData;
};

export default function AddProductView() {
  const navigate = useNavigate();

  const [productInfo, setProductInfo] = useState({
    storeId: "",
    warehouseId: "",
    name: "",
    slug: "",
    sku: "",
    sellingType: "",
    categoryId: "",
    subCategoryId: "",
    brandId: "",
    unitId: "",
    itemCode: "",
    barcodeSymbology: "",
    description: "",
  });

  const [pricing, setPricing] = useState({
    productType: "SIMPLE",
    quantity: "",
    costPrice: "",
    price: "",
    taxType: "",
    discountType: "",
    discountValue: "",
    quantityAlert: "",
  });

  const [images, setImages] = useState([]);

  const [customs, setCustoms] = useState({
    warrantyId: "",
    manufacturer: "",
    manufacturedDate: "",
    expiryDate: "",
  });

  const [options, setOptions] = useState({
    stores: [],
    warehouses: [],
    categories: [],
    subCategories: [],
    brands: [],
    units: [],
    warranties: [],
  });

  const [loading, setLoading] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(false);

  useEffect(() => {
    const loadOptions = async () => {
      try {
        setOptionsLoading(true);
        const data = await getCreateProductOptions();
        setOptions(data);
      } catch (error) {
        console.error("Failed to load product options", error);
      } finally {
        setOptionsLoading(false);
      }
    };

    loadOptions();
  }, []);

  const handleGenerateSku = async () => {
    const sku = await generateProductSku();
    setProductInfo((prev) => ({ ...prev, sku }));
  };

  const handleGenerateItemCode = async () => {
    const itemCode = await generateProductItemCode();
    setProductInfo((prev) => ({ ...prev, itemCode }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();

    const payload = buildProductPayload(productInfo, pricing, customs, images);

    try {
      setLoading(true);
      await createProduct(payload);
      appToast.success("Product added successfully");
      navigate("/products");
    } catch (error) {
      console.error("Product create failed", error);
      appToast.error(error.response?.data?.message || "Failed to add product.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <ProductInformationCard
        values={productInfo}
        onChange={setProductInfo}
        options={options}
        optionsLoading={optionsLoading}
        onGenerateSku={handleGenerateSku}
        onGenerateItemCode={handleGenerateItemCode}
        onAddCategory={() => console.log("Open Add Category modal")}
      />

      <PricingStocksSection values={pricing} onChange={setPricing} />
      <ImagesSection files={images} setFiles={setImages} />

      <CustomFieldsSection
        values={customs}
        onChange={setCustoms}
        warranties={options.warranties}
        optionsLoading={optionsLoading}
      />

      <div className="flex items-center justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate("/products")}
          disabled={loading}
        >
          Cancel
        </Button>

        <Button type="submit" disabled={loading}>
          {loading ? "Adding..." : "Add Product"}
        </Button>
      </div>
    </form>
  );
}
